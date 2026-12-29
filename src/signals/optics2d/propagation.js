/**
 * propagation.js - Scalar diffraction propagation of a 2D complex field.
 *
 * Three regimes share one Fourier-optics engine:
 *   - Angular spectrum (rigorous, includes evanescent cutoff)
 *   - Fresnel transfer-function (paraxial near field)
 *   - Fraunhofer (far field, single FFT with output-plane rescaling)
 *
 * Field arrays are row-major Float64Arrays of length rows*cols. Lengths are in
 * metres; pixelPitch and optional pixelPitchY are metres/pixel. Omitted Y pitch
 * equals X pitch. Returns { real, imag } in the same layout.
 * Invalid physical parameters return null with a diagnostic before any FFT.
 */

import { sourceSpectrum, filterPlanes } from './opticalSpectrum.js';
import { createFFT2DTransform, fftshift2D } from './opticsFFT.js';
import { axisOrigin2D, spatialGrid2D, readSpatialGrid2D } from '../spatialGrid2D.js';
import { binaryExponent, binaryParts, divideBinary64Units } from '../../math/binaryParts.js';
import { phaseCarrierParams } from './gpu/phaseCarrier.js';
import { diffractionAxes, diffractionAxis, diffractionPhasor, rotateQuarterTurns } from './quadraticDiffraction.js';

// Both transfer functions are even in each frequency. Evaluate one
// quadrant, including Nyquist, and share it across conjugate bins.
function evenTransfer(rows, cols, pitch, makeH, params, method) {
  // A linked field may change while the optics stay fixed, or the optics
  // may change with the field fixed. Key each of the two independently.
  const { workspace } = params;
  const previous = workspace?.transfer;
  const wavelength = params.wavelength ?? 0.5e-6, distance = params.distance ?? 0;
  if (previous && previous.method === method && previous.rows === rows && previous.cols === cols &&
      previous.wavelength === wavelength && previous.distance === distance &&
      previous.dx === pitch.dx && previous.dy === pitch.dy) return previous;

  if (workspace) workspace.transfer = null;
  const width = Math.floor(cols / 2) + 1, height = Math.floor(rows / 2) + 1;
  const reuse = previous?.re.length === width * height;
  const re = reuse ? previous.re : new Float64Array(width * height);
  const im = reuse ? previous.im : new Float64Array(re.length);
  const h = { re: 0, im: 0 };
  for (let r = 0; r < height; r++) {
    const fy = r / (rows * pitch.dy);
    for (let c = 0; c < width; c++) {
      makeH(c / (cols * pitch.dx), fy, h, c, r);
      re[r * width + c] = h.re;
      im[r * width + c] = h.im;
    }
  }
  const table = { re, im, width, method, rows, cols, wavelength, distance, dx: pitch.dx, dy: pitch.dy };
  // One quadrant pair fits a 1024² worker. Larger tables are transient.
  if (workspace && re.byteLength + im.byteLength <= 5 * 1024 * 1024) workspace.transfer = table;
  return table;
}

// For a real source both Re(H) and Im(H) filter it independently into
// real planes. Balance the two contributions before a packed inverse FFT.
// Measure the occupied bins only. A nonzero value is never rounded to zero.
function transferPeaks(real, imag, rows, cols, h) {
  let peakR = 0, peakI = 0;
  for (let r = 0; r < rows; r++) {
    const row = Math.min(r, rows - r) * h.width;
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c, k = row + Math.min(c, cols - c);
      const level = Math.max(Math.abs(real[i]), Math.abs(imag[i]));
      peakR = Math.max(peakR, level * Math.abs(h.re[k]));
      peakI = Math.max(peakI, level * Math.abs(h.im[k]));
    }
  }
  return { peakR, peakI };
}

// The forward FFT of one real plane is Hermitian. Before boosting a
// weak transfer component, remove disagreement between paired bins.
// Otherwise their FFT roundoff would also be boosted and leak back
// into the strong channel. Never project a complex input this way.
function pairRealSpectrum(real, imag, rows, cols) {
  for (let r = 0; r <= rows / 2; r++) {
    const partner = r ? (rows - r) * cols : 0;
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c, j = partner + (c ? cols - c : 0);
      if (j < i) continue;
      const x = .5 * (real[i] + real[j]), y = .5 * (imag[i] - imag[j]);
      real[i] = real[j] = x;
      imag[i] = y;
      imag[j] = -y;
    }
  }
}

// For an exact periodic translation, reindexing preserves empty sites
// and weak components that an FFT round trip can change in sign.
function shiftedField(real, imag, rows, cols, pitch, x = 0, y = 0, cr = 1, ci = 0) {
  const copy = data => x || y ? fftshift2D(data, rows, cols, { x, y }) : Float64Array.from(data);
  const re = copy(real), im = copy(imag);
  if (cr !== 1 || ci !== 0) {
    for (let i = 0; i < re.length; i++) {
      const a = re[i], b = im[i];
      re[i] = a * cr - b * ci;
      im[i] = a * ci + b * cr;
    }
  }
  return { real: re, imag: im, spatialGrid: pitch };
}

function identicalRows(real, imag, cols) {
  for (let i = cols; i < real.length; i++) {
    if (real[i] !== real[i - cols] || imag[i] !== imag[i - cols]) return false;
  }
  return true;
}

function identicalColumns(real, imag, cols) {
  for (let row = 0; row < real.length; row += cols) {
    for (let i = row + 1; i < row + cols; i++) {
      if (real[i] !== real[row] || imag[i] !== imag[row]) return false;
    }
  }
  return true;
}

// A field constant along one axis has only DC on that axis. The same
// transfer and FFT therefore act on one profile. Require exact agreement
// in both channels, including the last pixel and any weak quadrature.
function propagateWithTransfer(real, imag, rows, cols, pitch, evaluate, params, method) {
  const grid = rows > 1 && cols > 1;
  const oneRow = grid && identicalRows(real, imag, cols);
  const oneColumn = grid && !oneRow && identicalColumns(real, imag, cols);
  const height = oneRow ? 1 : rows, width = oneColumn ? 1 : cols;
  const h = evenTransfer(height, width, pitch, evaluate, params, method);
  if (!oneRow && !oneColumn) return applyTransfer(real, imag, rows, cols, pitch, h, params.workspace);

  function profile(input) {
    if (oneRow) return input.slice(0, cols);
    const line = new Float64Array(rows);
    for (let r = 0; r < rows; r++) line[r] = input[r * cols];
    return line;
  }
  const field = applyTransfer(profile(real), profile(imag), height, width, pitch, h);
  function expand(line) {
    const Output = params.forUpload ? Float32Array : Float64Array;
    const output = new Output(rows * cols);
    for (let r = 0; r < rows; r++) {
      if (oneRow) output.set(line, r * cols);
      else output.fill(line[r], r * cols, (r + 1) * cols);
    }
    return output;
  }
  return { real: expand(field.real), imag: expand(field.imag), spatialGrid: pitch };
}

/** Apply a frequency-domain transfer function H(fx,fy) and inverse transform. */
function applyTransfer(real, imag, rows, cols, pitch, h, workspace) {
  const transform = createFFT2DTransform(rows, cols);

  function propagate(source, quadrature, cache = workspace) {
    const spectrum = sourceSpectrum(source, quadrature, rows, cols, transform, cache);
    const { real: re, imag: im } = filterPlanes(spectrum, cache);
    let gainR = 1, gainI = 1, weak, gain = 1;
    if (!quadrature) {
      const { peakR, peakI } = transferPeaks(re, im, rows, cols, h);
      const high = Math.max(peakR, peakI), low = Math.min(peakR, peakI);
      if (Number.isFinite(high) && low < high / 4096) {
        weak = peakR < peakI ? re : im;
        gain = low === 0 ? 0 : 2 ** Math.min(1023, binaryExponent(high) - binaryExponent(low) - 1);
        if (gain) pairRealSpectrum(re, im, rows, cols);
        if (gain && peakR < peakI) gainR = gain;
        if (gain && peakI < peakR) gainI = gain;
      }
    }
    for (let r = 0; r < rows; r++) {
      const row = Math.min(r, rows - r) * h.width;
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c, k = row + Math.min(c, cols - c);
        const ar = re[i], ai = im[i], hr = h.re[k], hi = h.im[k];
        re[i] = ar * hr * gainR - ai * hi * gainI;
        im[i] = ar * hi * gainI + ai * hr * gainR;
      }
    }
    transform(re, im, true);
    if (gain === 0) weak.fill(0);
    else if (weak) for (let i = 0; i < weak.length; i++) weak[i] /= gain;
    return { real: re, imag: im, spatialGrid: pitch };
  }

  // A complex transfer mixes the input channels. As in 4f filtering,
  // protect a component more than 12 bits below its partner from FFT
  // roundoff. Only two nonzero, strongly unequal inputs need a second pair.
  let peakR = 0, peakI = 0;
  for (let i = 0; i < real.length; i++) {
    peakR = Math.max(peakR, Math.abs(real[i]));
    peakI = Math.max(peakI, Math.abs(imag[i]));
  }
  const peak = Math.max(peakR, peakI);
  if (!Number.isFinite(peak) || Math.min(peakR, peakI) >= peak / 4096) return propagate(real, imag);
  if (!peakI) return propagate(real);
  // If the channels must be propagated separately, retain only the
  // spectrum of the real part. Avoid evicting it on each edit.
  const b = propagate(imag, undefined, peakR ? null : workspace);
  if (!peakR) {
    for (let i = 0; i < b.imag.length; i++) b.imag[i] = -b.imag[i];
    return { real: b.imag, imag: b.real, spatialGrid: pitch };
  }
  const a = propagate(real);
  for (let i = 0; i < real.length; i++) {
    a.real[i] -= b.imag[i];
    a.imag[i] += b.real[i];
  }
  return a;
}

function propagationPitch(params, rows, cols) {
  if (params.spatialGrid) {
    try {
      const grid = readSpatialGrid2D(params.spatialGrid);
      if (grid.unavailable) throw new RangeError(grid.unavailable);
      return grid;
    } catch (error) { console.error('[propagation]', error.message); return null; }
  }
  const dx = params.pixelPitch ?? 1e-5;
  const dy = params.pixelPitchY ?? dx;
  if (!(Number.isFinite(dx) && dx > 0 && Number.isFinite(dy) && dy > 0)) {
    console.error('[propagation] Pixel pitches must be positive and finite');
    return null;
  }
  return spatialGrid2D({ dx, dy, x0: -Math.floor(cols / 2) * dx, y0: -Math.floor(rows / 2) * dy });
}

function validMedium(lambda, z) {
  if (Number.isFinite(lambda) && lambda > 0 && Number.isFinite(z)) return true;
  console.error('[propagation] Wavelength must be positive and finite; distance must be finite');
  return false;
}

// At grazing incidence, the sign of 1 - (λfx)² - (λfy)² decides whether
// a whole Fourier component survives. Form this small difference before
// rounding. A grid supplies f = bin/(N·pitch), including unequal or reversed
// axes. The point transfer API instead supplies the frequencies directly.
function longitudinalRatio(lambda, fx, fy, col, row, cols, rows, pitch) {
  const l = binaryParts(lambda);
  function term(frequency, index, count, step) {
    const f = binaryParts(pitch ? (index < count / 2 ? index : index - count) : frequency);
    if (!f.coefficient) return { n: 0n, d: 1n };
    const spacing = binaryParts(step ?? 1);
    const shift = 2n * BigInt(l.shift + f.shift - spacing.shift);
    const n = (l.coefficient * f.coefficient) ** 2n;
    const d = (spacing.coefficient * BigInt(count ?? 1)) ** 2n;
    return shift > 0n ? { n: n << shift, d } : { n, d: d << -shift };
  }
  const x = term(fx, col, cols, pitch?.dx), y = term(fy, row, rows, pitch?.dy);
  const denominator = x.d * y.d;
  return { numerator: denominator - x.n * y.d - y.n * x.d, denominator };
}

// T = 4 |z| cos θ / λ counts quarter turns along the optical axis. Near
// an integer m, compute T-m = (T²-m²)/(T+m) with an exact numerator.
// A Pythagorean diffraction order can land on an axis just as DC can.
// The neighboring pitch or wavelength must retain its signed residual.
function refineAngularPhase(ratio, estimate, lambda, distance, out) {
  const nearest = Math.round(estimate);
  if (!Number.isSafeInteger(nearest) || nearest < 1) return;
  const l = binaryParts(lambda), z = binaryParts(distance);
  const shift = BigInt(4 + 2 * (z.shift - l.shift));
  let n = ratio.numerator * z.coefficient ** 2n;
  let d = ratio.denominator * l.coefficient ** 2n;
  if (shift > 0n) n <<= shift;
  else d <<= -shift;
  const residual = n - BigInt(nearest) ** 2n * d;
  const sign = Math.sign(distance);
  const offset = divideBinary64Units(residual << 1074n, d) / (estimate + nearest);
  if (Math.abs(offset) <= .5) rotateQuarterTurns(sign * nearest, sign * offset, out);
}

function prepareAngularSpectrum(params, rows, cols, pitch) {
  const lambda = params.wavelength ?? 0.5e-6;
  const z = params.distance ?? 0;
  if (!validMedium(lambda, z)) return null;
  const kz = ((2 * Math.PI) / lambda) * z;
  const { u_carrierCos: ckz, u_carrierSin: skz } = phaseCarrierParams(lambda, z);
  return (fx, fy, out, col, row) => {
    const q = (lambda * fx) ** 2 + (lambda * fy) ** 2;
    let arg = 1 - q, exact;
    // A loss of 16 or more bits in the subtraction also degrades the
    // square root and phase. Refine the value, never snap it to the edge.
    if (Math.abs(arg) <= 2 ** -16) {
      exact = longitudinalRatio(lambda, fx, fy, col, row, cols, rows, pitch);
      // Even an evanescent excess smaller than the least subnormal is negative.
      arg = exact.numerator < 0n ? -1 : divideBinary64Units(exact.numerator << 1074n, exact.denominator);
    }
    if (arg < 0) { out.re = 0; out.im = 0; return; }
    if (arg === 0) { out.re = 1; out.im = 0; return; }
    const cosine = Math.sqrt(arg);
    let phase;
    if (exact) {
      phase = kz * cosine;
      out.re = Math.cos(phase); out.im = Math.sin(phase);
    } else {
      // Separate carrier and diffraction. Rationalize sqrt(1-q)-1 so
      // near-axis phase survives rounding of 1-q to one.
      phase = -kz * q / (1 + cosine);
      const cp = Math.cos(phase), sp = Math.sin(phase);
      out.re = ckz * cp - skz * sp; out.im = skz * cp + ckz * sp;
    }
    // Revisit only ambiguous phases. Loss in the square root grows at
    // grazing incidence, where the exact branch above already protects it.
    const uncertainty = 32 * Number.EPSILON * Math.abs(phase) / (exact ? 1 : cosine);
    if (Math.min(Math.abs(out.re), Math.abs(out.im)) < Math.min(2 ** -23, uncertainty)) {
      exact ??= longitudinalRatio(lambda, fx, fy, col, row, cols, rows, pitch);
      refineAngularPhase(exact, 4 * Math.abs(z / lambda) * cosine, lambda, z, out);
    }
  };
}

/**
 * Angular-spectrum transfer function H(fx,fy) at distance z. Propagating
 * components have unit magnitude; evanescent components (arg<0) are zeroed.
 * fx, fy are spatial frequencies in cycles/length. Returns { re, im }.
 */
export function angularSpectrumTransfer(fx, fy, params = {}) {
  const evaluate = prepareAngularSpectrum(params);
  if (!evaluate) return null;
  const out = { re: 0, im: 0 };
  evaluate(fx, fy, out);
  return out;
}

function prepareFresnel(params, rows, cols, pitch) {
  const lambda = params.wavelength ?? 0.5e-6;
  const z = params.distance ?? 0;
  if (!validMedium(lambda, z)) return null;
  const { u_carrierCos: ckz, u_carrierSin: skz } = phaseCarrierParams(lambda, z);
  const axes = pitch && diffractionAxes(lambda, -z, rows, cols, pitch);
  function evaluate(fx, fy, out, col, row) {
    if (pitch) {
      diffractionPhasor(axes.x, axes.y, Math.min(col, cols - col), Math.min(row, rows - row), out);
    } else {
      diffractionPhasor(diffractionAxis(lambda, -z, 1, 1, fx), diffractionAxis(lambda, -z, 1, 1, fy), 0, 0, out);
    }
    const cp = out.re, sp = out.im;
    // Keep the phase factors separate so a small diffraction phase is not lost
    // when added to a much larger carrier phase.
    out.re = ckz * cp - skz * sp;
    out.im = ckz * sp + skz * cp;
  }
  return { evaluate, axes, ckz, skz };
}

/**
 * Fresnel (paraxial) transfer function H = exp(j k z) exp(-j pi lambda z (fx^2+fy^2)).
 * Returns { re, im }.
 */
export function fresnelTransfer(fx, fy, params = {}) {
  const transfer = prepareFresnel(params);
  if (!transfer) return null;
  const out = { re: 0, im: 0 };
  transfer.evaluate(fx, fy, out);
  return out;
}

/**
 * Angular-spectrum propagation with evanescent components discarded; propagating components
 * keep unit magnitude (energy preserved), evanescent components are zeroed.
 */
export function propagateAngularSpectrum(real, imag, rows, cols, params = {}) {
  const pitch = propagationPitch(params, rows, cols);
  if (!pitch) return null;
  const evaluate = prepareAngularSpectrum(params, rows, cols, pitch);
  if (!evaluate) return null;
  // A zero angular-spectrum step can still suppress evanescent frequencies.
  // Check the largest sampled diagonal exactly, including odd dimensions.
  if ((params.distance ?? 0) === 0 && longitudinalRatio(params.wavelength ?? .5e-6,
    0, 0, Math.floor(cols / 2), Math.floor(rows / 2), cols, rows, pitch).numerator >= 0n) {
    return shiftedField(real, imag, rows, cols, pitch);
  }
  return propagateWithTransfer(real, imag, rows, cols, pitch, evaluate, params, 'angular-spectrum');
}

/**
 * Fresnel (paraxial) transfer-function propagation:
 *   H = exp(j k z) exp(-j pi lambda z (fx^2 + fy^2))
 */
export function propagateFresnel(real, imag, rows, cols, params = {}) {
  const pitch = propagationPitch(params, rows, cols);
  if (!pitch) return null;
  const transfer = prepareFresnel(params, rows, cols, pitch);
  if (!transfer) return null;
  const { axes, ckz, skz, evaluate } = transfer;
  const x = axes.x.sampleShift, y = axes.y.sampleShift;
  if (x !== null && y !== null) return shiftedField(real, imag, rows, cols, pitch, x, y, ckz, skz);
  return propagateWithTransfer(real, imag, rows, cols, pitch, evaluate, params, 'fresnel');
}

/** Validate and prepare shared Fraunhofer sampling, origin and carrier data. */
export function prepareFraunhofer(params = {}, rows, cols) {
  const lambda = params.wavelength ?? 0.5e-6;
  const z = params.distance ?? 1;
  const pitch = propagationPitch(params, rows, cols);
  if (!pitch) return null;
  const { dx, dy } = pitch;
  if (!validMedium(lambda, z)) return null;
  if (z === 0) {
    console.error('[propagation] Fraunhofer requires nonzero distance');
    return null;
  }
  const k = (2 * Math.PI) / lambda;
  const { u_carrierCos: ckz, u_carrierSin: skz } = phaseCarrierParams(lambda, z);
  const dxOut = lambda * z / (cols * dx), dyOut = lambda * z / (rows * dy);
  const cx = Math.floor(cols / 2), cy = Math.floor(rows / 2);
  return { lambda, z, k, ckz, skz, dxOut, dyOut, cx, cy, rows, cols,
    pf: 1 / (lambda * z), area: Math.abs(dx * dy),
    pitch, axes: diffractionAxes(lambda, z, rows, cols, pitch),
    shiftX: pitch.x0 / dx + cx, shiftY: pitch.y0 / dy + cy };
}

// Shared scalar prefactor for the active FFT path and retained shader parity
// reference. The caller may reuse out to avoid allocating once per pixel.
export function applyFraunhoferPrefactor(fr, fi, col, row, p, out = {}) {
  diffractionPhasor(p.axes.x, p.axes.y, Math.abs(col - p.cx), Math.abs(row - p.cy), out);
  const cq0 = out.re, sq0 = out.im;
  const cq = p.ckz * cq0 - p.skz * sq0, sq = p.skz * cq0 + p.ckz * sq0;
  const pr = sq * p.pf, pi = -cq * p.pf;
  let real = fr, imag = fi;
  if (p.shiftX || p.shiftY) {
    const originPhase = -2 * Math.PI * ((col - p.cx) * p.shiftX / p.cols + (row - p.cy) * p.shiftY / p.rows);
    const co = Math.cos(originPhase), so = Math.sin(originPhase);
    real = fr * co - fi * so;
    imag = fr * so + fi * co;
  }
  out.re = (pr * real - pi * imag) * p.area;
  out.im = (pr * imag + pi * real) * p.area;
  return out;
}

/**
 * Fraunhofer (far-field) propagation via a single FFT. The output-plane sample
 * spacing is dx_out = lambda z / (N dx). Returns the complex far field; the
 * leading 1/(j lambda z) factor and output-plane quadratic phase are applied so
 * magnitudes are physically scaled. Returns the field plus its output pitch.
 */
export function propagateFraunhofer(real, imag, rows, cols, params = {}) {
  const prepared = prepareFraunhofer(params, rows, cols);
  if (!prepared) return null;
  const { dxOut, dyOut, cx, cy, pitch } = prepared;

  // Move the nearest whole sample to FFT bin zero by periodic indexing.
  // Only the residual physical displacement needs a phase ramp, even if
  // the sampled origin is just outside a cropped field.
  const x = axisOrigin2D(pitch.x0, pitch.dx), y = axisOrigin2D(pitch.y0, pitch.dy);
  const shift = { x: cols - (x.index % cols), y: rows - (y.index % rows) };
  prepared.shiftX = x.offset / pitch.dx;
  prepared.shiftY = y.offset / pitch.dy;
  // The nearest integer origin sets the shift before the FFT. Fractional
  // positions, distance and wavelength only affect the prefactor below.
  const transform = createFFT2DTransform(rows, cols);
  const { real: inR, imag: inI } = sourceSpectrum(real, imag, rows, cols, transform, params.workspace, { shift });
  const Output = params.forUpload ? Float32Array : Float64Array;
  const out = { real: new Output(rows * cols), imag: new Output(rows * cols) };
  const value = { re: 0, im: 0 };
  for (let r = 0; r < rows; r++) {
    const source = (r < cy ? r + rows - cy : r - cy) * cols;
    for (let c = 0; c < cols; c++) {
      const bin = source + (c < cx ? c + cols - cx : c - cx);
      applyFraunhoferPrefactor(inR[bin], inI[bin], c, r, prepared, value);
      const idx = r * cols + c;
      out.real[idx] = value.re; out.imag[idx] = value.im;
    }
  }
  out.outputPitch = { dx: dxOut, dy: dyOut };
  out.spatialGrid = spatialGrid2D({ dx: dxOut, dy: dyOut, x0: -cx * dxOut, y0: -cy * dyOut });
  return out;
}
