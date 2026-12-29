import { prepareTurbulenceSpectrum, turbulenceShape, turbulenceWeight } from './turbulenceSpectrum.js';
import { fabryPerotParameters, fabryPerotSample } from './fabryPerot.js';
import { prepareNewtonRings, newtonRingsSample } from './newtonRings.js';
import { prepareTwoBeam, twoBeamSample } from './twoBeam.js';
import { usafTargetField } from './usafTarget.js';
import { slantedEdgeParameters, slantedEdgeDirection, slantedEdgeSample } from './slantedEdge.js';
export { erfApprox as erf } from './slantedEdge.js';
import { radialTargetParameters } from './radialTargetParameters.js';
import { radialTargetSample } from './radialTargetShape.js';
import { coordinatesAreFlat } from '../coordinateLayout2D.js';
import { zonePlateParameters } from './zonePlateParameters.js';
import { thinLensParameters } from './thinLensParameters.js';
import { lensletArrayParameters } from './lensletArrayParameters.js';
import { prepareGaussianBeam } from './gaussianBeamParameters.js';
/**
 * opticsGenerators.js - Pure math cores for the 2D optics generators.
 *
 * Each function returns a complex field { real, imag } as row-major Float64Arrays
 * of length dimX*dimY (row = y index 0..dimY-1, col = x index 0..dimX-1).
 * Analytic cores accept optional { xIndices, yIndices } from the app. Without
 * that grid, radial/translated cores use the geometric array center and lenslets
 * tile raw row/column coordinates. These are the math cores; a FunctionTerm2D.generateComplex (CPU)
 * and a GLSL shader (GPU) can both call the same formulas. No app dependencies
 * beyond the shared RNG and 1D FFT.
 *
 * Length / physical units: spatial parameters are in metres; pixel positions are
 * converted to physical positions through `pixelPitch` (metres per pixel). Where a
 * generator is naturally pixel-based (targets), parameters are in pixels.
 */

import { createRandom } from '../../random.js';
import { fft2DInverse } from '../../optics2d/opticsFFT.js';

/** Allocate a zeroed complex field. */
function field(dimX, dimY) {
  return { real: new Float64Array(dimX * dimY), imag: new Float64Array(dimX * dimY) };
}

/** Centered coordinate of a column/row index, with optional offset (pixels). */
function centeredCoords(dimX, dimY, centerX = 0, centerY = 0, coordinates) {
  // Standalone optics cores use their documented geometric center. Signal2D
  // supplies authored coordinates, whose origin and Y direction already exist.
  const cx = coordinates ? centerX : (dimX - 1) / 2 + centerX;
  const cy = coordinates ? centerY : (dimY - 1) / 2 + centerY;
  return { cx, cy };
}

// --- Phase / field generators (complex) ------------------------------------

// Shared quadratic phase for a single lens and every lenslet. Local lenslet
// coordinates need not be separable (hexagonal rows are staggered).
function lensPhaseParameters(focalLength, wavelength, pixelPitch) {
  return { coordinateScale: pixelPitch / Math.sqrt(wavelength) / Math.sqrt(Math.abs(focalLength)),
    phaseScale: -Math.PI * Math.sign(focalLength) };
}

function writeLensSample(out, idx, x, y, coordinateScale, phaseScale) {
  if (x === 0 && y === 0) {
    out.real[idx] = 1;
    out.imag[idx] = phaseScale * 0;
    return;
  }
  x *= coordinateScale;
  y *= coordinateScale;
  const phase = phaseScale * (x * x + y * y);
  out.real[idx] = Math.cos(phase);
  out.imag[idx] = Math.sin(phase);
}

// On a regular axis, opposite samples have a fixed sum of indices.
// Check the actual coordinates before using symmetry on custom grids.
function reflectionIndexSum(axis, size, center) {
  if (size < 2) return -1;
  const step = axis ? axis[1] - axis[0] : 1;
  const sum = 2 * (center - (axis ? axis[0] : 0)) / step;
  if (!Number.isInteger(sum) || sum < 1 || sum >= 2 * (size - 1)) return -1;
  for (let i = Math.max(0, sum - size + 1); i < sum - i; i++) {
    const x = (axis ? axis[i] : i) - center;
    const opposite = (axis ? axis[sum - i] : sum - i) - center;
    if (x !== -opposite) return -1;
  }
  return sum;
}

// The phase and amplitude of these fields depend only on squared
// offsets. Only copy complete pairs of reflected rows or columns.
function fillEvenRows(out, dimX, dimY, coordinates, cx, cy, writeColumns) {
  const xSum = reflectionIndexSum(coordinates?.xIndices, dimX, cx);
  const ySum = reflectionIndexSum(coordinates?.yIndices, dimY, cy);
  const firstCopy = xSum < 0 ? dimX : Math.floor(xSum / 2) + 1;
  const pastCopy = xSum < 0 ? dimX : Math.min(dimX, xSum + 1);
  for (let row = 0; row < dimY; row++) {
    const other = ySum - row;
    const base = row * dimX;
    if (other >= 0 && other < row) {
      out.real.copyWithin(base, other * dimX, (other + 1) * dimX);
      out.imag.copyWithin(base, other * dimX, (other + 1) * dimX);
      continue;
    }
    const y = (coordinates ? coordinates.yIndices[row] : row) - cy;
    writeColumns(base, y, 0, firstCopy);
    for (let col = firstCopy; col < pastCopy; col++) {
      out.real[base + col] = out.real[base + xSum - col];
      out.imag[base + col] = out.imag[base + xSum - col];
    }
    if (pastCopy < dimX) writeColumns(base, y, pastCopy, dimX);
  }
  return out;
}

/**
 * Thin lens: paraxial quadratic phase transmittance, unit amplitude.
 *   t = exp(-j pi r_phys^2 / (lambda f))
 */
export function thinLens2D(dimX, dimY, params = {}, coordinates) {
  params = thinLensParameters(params);
  const f = params.focalLength ?? 0.1;
  const lambda = params.wavelength ?? 0.5e-6;
  const pitch = params.pixelPitch ?? 1e-5;
  const { cx, cy } = centeredCoords(dimX, dimY, params.centerX ?? 0, params.centerY ?? 0, coordinates);
  const out = field(dimX, dimY);
  // Normalize lengths before squaring. The physical products can overflow or
  // underflow even when the dimensionless phase is small and representable.
  const { coordinateScale, phaseScale } = lensPhaseParameters(f, lambda, pitch);
  if (coordinates && coordinatesAreFlat(coordinates.xIndices, coordinates.yIndices, dimX, dimY)) {
    for (let i = 0; i < out.real.length; i++) {
      writeLensSample(out, i, coordinates.xIndices[i] - cx, coordinates.yIndices[i] - cy, coordinateScale, phaseScale);
    }
    return out;
  }
  return fillEvenRows(out, dimX, dimY, coordinates, cx, cy, (base, y, start, end) => {
    for (let col = start; col < end; col++) {
      const x = (coordinates ? coordinates.xIndices[col] : col) - cx;
      writeLensSample(out, base + col, x, y, coordinateScale, phaseScale);
    }
  });
}

function writeBeamSample(out, idx, x, y, p, ampScale) {
  const amp = ampScale * Math.exp(-((x * p.envelopeScale) ** 2 + (y * p.envelopeScale) ** 2));
  if (amp === 0) return;
  const phase = p.curvatureSign * ((x * p.curvatureScale) ** 2 + (y * p.curvatureScale) ** 2) - p.gouy;
  // Multiply phase factors instead of adding the small residual to k*z.
  const c = Math.cos(phase), s = Math.sin(phase);
  out.real[idx] = amp * (p.u_carrierCos * c - p.u_carrierSin * s);
  out.imag[idx] = amp * (p.u_carrierSin * c + p.u_carrierCos * s);
}

/**
 * Fundamental TEM00 Gaussian beam complex field at propagation distance z.
 * Uses exp(-iωt), matching positive-z Fresnel/AS propagation and the thin lens.
 */
export function gaussianBeam2D(dimX, dimY, params = {}, coordinates) {
  const p = prepareGaussianBeam(params);
  const { cx, cy } = centeredCoords(dimX, dimY, p.centerX, p.centerY, coordinates);
  const ampScale = p.amplitude * p.inverseSpread;
  const out = field(dimX, dimY);
  if (ampScale === 0) return out;
  if (coordinates && coordinatesAreFlat(coordinates.xIndices, coordinates.yIndices, dimX, dimY)) {
    for (let i = 0; i < out.real.length; i++) {
      writeBeamSample(out, i, coordinates.xIndices[i] - cx, coordinates.yIndices[i] - cy, p, ampScale);
    }
    return out;
  }
  return fillEvenRows(out, dimX, dimY, coordinates, cx, cy, (base, y, start, end) => {
    for (let col = start; col < end; col++) {
      const x = (coordinates ? coordinates.xIndices[col] : col) - cx;
      writeBeamSample(out, base + col, x, y, p, ampScale);
    }
  });
}

// Only reuse a cell when its sampled offsets repeat exactly. Custom grids
// may contain a partial last cell or a discontinuity within a row.
function repeatsAfter(offsets, period) {
  for (let i = period; i < offsets.length; i++) {
    if (offsets[i] !== offsets[i - period]) return false;
  }
  return true;
}

/**
 * Lenslet array: grid of identical thin-lens phase cells (Shack-Hartmann front end).
 */
export function lensletArray2D(dimX, dimY, params = {}, coordinates) {
  params = lensletArrayParameters(params);
  const { lensletPitch: pitchPx, fillFactor: fill, configuration } = params;
  if (fill === 0) return field(dimX, dimY);
  const half = pitchPx / 2;
  const hex = configuration === 'circular-hex';
  const square = configuration === 'square';
  const rowPitch = hex ? pitchPx * Math.sqrt(3) / 2 : pitchPx;
  const wrap = x => ((x % pitchPx) + pitchPx) % pitchPx - half;
  // Precompute the two possible X offsets, avoiding per-pixel allocations and
  // modulo. Hex rows have centers (m+1/2+parity(n)/2)*p, (n+1/2)*rowPitch.
  const flat = coordinates && coordinatesAreFlat(coordinates.xIndices, coordinates.yIndices, dimX, dimY);
  const xEven = flat ? null : Float64Array.from({ length: dimX }, (_, i) => wrap(coordinates ? coordinates.xIndices[i] : i));
  const xOdd = !flat && hex ? Float64Array.from({ length: dimX }, (_, i) => wrap((coordinates ? coordinates.xIndices[i] : i) - half)) : null;
  const { coordinateScale, phaseScale } = lensPhaseParameters(params.lensletFocalLength, params.wavelength, params.pixelPitch);
  const out = field(dimX, dimY);
  // Paired samples can change lenslet row at every site. Per-axis grids
  // share row geometry and reuse the precomputed wrapped X coordinates.
  const span = flat ? 1 : dimX;
  // A pitch of 16.5 pixels returns to the same sample after 33 pixels.
  // Try whole multiples that fit the grid, then verify the actual offsets.
  let period = pitchPx;
  while (!Number.isInteger(period) && period < Math.max(dimX, dimY)) period *= 2;
  const canRepeat = !flat && Number.isInteger(period);
  const columns = canRepeat && period < span && repeatsAfter(xEven, period)
    && (!hex || repeatsAfter(xOdd, period)) ? period : span;
  for (let start = 0; start < out.real.length; start += span) {
    const row = start / span;
    const y = coordinates ? coordinates.yIndices[row] : row;
    const lowerRow = Math.floor(y / rowPitch - .5);
    const odd = ((lowerRow % 2) + 2) % 2;
    const firstX = hex && odd ? xOdd : xEven;
    const secondX = odd ? xEven : xOdd;
    const dy = hex ? y - (lowerRow + .5) * rowPitch : wrap(y);
    if (canRepeat && !hex && row >= period) {
      const previous = row - period;
      if (dy === wrap(coordinates ? coordinates.yIndices[previous] : previous)) {
        const from = previous * span;
        out.real.copyWithin(start, from, from + span);
        out.imag.copyWithin(start, from, from + span);
        continue;
      }
    }
    const nextDy = dy - rowPitch;
    for (let col = 0; col < columns; col++) {
      const idx = start + col;
      const x = flat ? coordinates.xIndices[idx] : 0;
      let lx = flat ? wrap(x - (hex && odd ? half : 0)) : firstX[col];
      let ly = dy;
      const otherX = hex ? (flat ? wrap(x - (odd ? 0 : half)) : secondX[col]) : 0;
      // The nearest center is in one of the two rows bracketing y. Checking
      // both is essential near staggered row boundaries; nearest-row rounding
      // alone cuts circular lenslets into horizontal strips.
      if (hex && Math.hypot(otherX, nextDy) < Math.hypot(lx, ly)) {
        lx = otherX; ly = nextDy;
      }
      const apertureDistance = square ? Math.max(Math.abs(lx), Math.abs(ly)) : Math.hypot(lx, ly);
      if (apertureDistance <= half * fill) {
        writeLensSample(out, idx, lx, ly, coordinateScale, phaseScale);
      }
    }
    for (let filled = columns; filled < span; filled *= 2) {
      const end = start + Math.min(filled, span - filled);
      out.real.copyWithin(start + filled, start, end);
      out.imag.copyWithin(start + filled, start, end);
    }
  }
  return out;
}

// --- Real-valued intensity / transmittance generators ----------------------

/**
 * Fresnel zone plate transmittance: 0.5 (1 + cos(pi r_phys^2 / (lambda f))).
 * Optional binaryThreshold turns the sinusoid into a Soret (binary) plate.
 */
export function zonePlate2D(dimX, dimY, params = {}, coordinates) {
  params = zonePlateParameters(params);
  const f = params.focalLength ?? 0.1;
  const lambda = params.wavelength ?? 0.5e-6;
  const pitch = params.pixelPitch ?? 1e-5;
  const binary = params.binaryThreshold; // undefined = sinusoidal
  const { cx, cy } = centeredCoords(dimX, dimY, params.centerX ?? 0, params.centerY ?? 0, coordinates);
  const out = field(dimX, dimY);
  // Ratios preserve exactly representable dyadic coefficients without taking
  // separate, rounded square roots of wavelength and focal length.
  const coefficient = (pitch / lambda) * (pitch / Math.abs(f));
  const coordinateScale = pitch / Math.sqrt(lambda) / Math.sqrt(Math.abs(f));
  // Compare phase distances in binary mode. A smooth value rounded to 1
  // can still be below an inclusive threshold of exactly 1.
  let cutoff;
  if (binary != null) {
    if (binary < 0.25) cutoff = 2 * Math.asin(Math.sqrt(binary)) / Math.PI;
    else if (binary > 0.75) cutoff = 2 * Math.asin(Math.sqrt(1 - binary)) / Math.PI;
    else cutoff = Math.asin(2 * binary - 1) / Math.PI;
  }
  const flat = coordinates && coordinatesAreFlat(coordinates.xIndices, coordinates.yIndices, dimX, dimY);
  const plate = {
    real: out.real, xs: coordinates?.xIndices, ys: flat ? coordinates.yIndices : null,
    cx, cy, coefficient, coordinateScale, binary, cutoff,
  };
  const writeColumns = (base, y, start, end) => writeZonePlateColumns(plate, base, y, start, end);
  if (flat) {
    writeColumns(0, 0, 0, out.real.length);
    return out;
  }
  return fillEvenRows(out, dimX, dimY, coordinates, cx, cy, writeColumns);
}

function writeZonePlateColumns(plate, base, rowY, start, end) {
  const { real, xs, ys, cx, cy, coefficient, coordinateScale, binary, cutoff } = plate;
  for (let col = start; col < end; col++) {
    const idx = base + col;
    const x = (xs ? xs[col] : col) - cx;
    const y = ys ? ys[idx] - cy : rowY;
    // The optical axis has zero phase even if the off-axis coefficient overflows.
    if (x === 0 && y === 0) {
      real[idx] = 1;
      continue;
    }
    let phase = (x * x + y * y) * coefficient;
    // Scale before squaring if the physical ratio or unscaled radius
    // underflows or overflows while their product remains representable.
    if (!Number.isFinite(phase) || phase === 0) {
      phase = (x * coordinateScale) ** 2 + (y * coordinateScale) ** 2;
    }
    // Remove full turns. Phase is nonnegative and has period two here.
    const reduced = phase - 2 * Math.floor(phase / 2);
    const fromPeak = Math.min(reduced, 2 - reduced);
    let t;
    if (binary == null) {
      // Near a dark fringe, adding equally large opposite terms can round
      // a weak signal to zero. Use distance from the minimum there.
      if (fromPeak > 0.75) {
        const sine = Math.sin((Math.PI / 2) * (1 - fromPeak));
        t = sine * sine;
      } else {
        // Keep exact half height at the binary boundary.
        t = 0.5 + 0.5 * Math.sin(Math.PI * (0.5 - fromPeak));
      }
    } else if (binary < 0.25) {
      t = Number(Math.abs(1 - reduced) >= cutoff);
    } else if (binary > 0.75) {
      t = Number(fromPeak <= cutoff);
    } else {
      t = Number(0.5 - fromPeak >= cutoff);
    }
    real[idx] = t;
  }
}

/**
 * Newton's rings: dark-centered concentric fringes, I = I0 (1 - cos(2 pi r_phys^2 / (lambda R))).
 */
export function newtonRings2D(dimX, dimY, params = {}, coordinates) {
  const q=prepareNewtonRings(params),out=field(dimX,dimY);
  const flat=coordinates?coordinatesAreFlat(coordinates.xIndices,coordinates.yIndices,dimX,dimY):false;
  for(let row=0;row<dimY;row++)for(let col=0;col<dimX;col++) {
    const i=row*dimX+col;
    const x=coordinates?coordinates.xIndices[flat?i:col]:col-(dimX-1)/2;
    const y=coordinates?coordinates.yIndices[flat?i:row]:row-(dimY-1)/2;
    out.real[i]=newtonRingsSample(x,y,q);
  }
  return out;
}

/**
 * Fabry-Perot Airy pattern: I = I0 / (1 + F sin^2(delta/2)) with concentric rings,
 * F = 4R/(1-R)^2, delta = delta0 - beta r^2 (small-angle ring phase).
 */
export function fabryPerot2D(dimX, dimY, params = {}, coordinates) {
  const p=fabryPerotParameters(params),out=field(dimX,dimY);
  const flat=coordinates?coordinatesAreFlat(coordinates.xIndices,coordinates.yIndices,dimX,dimY):false;
  for(let row=0;row<dimY;row++)for(let col=0;col<dimX;col++) {
    const i=row*dimX+col;
    const x=coordinates?coordinates.xIndices[flat?i:col]:col-(dimX-1)/2;
    const y=coordinates?coordinates.yIndices[flat?i:row]:row-(dimY-1)/2;
    out.real[i]=fabryPerotSample(x,y,p);
  }
  return out;
}

/**
 * Two-beam interference straight fringes:
 *   I = I1 + I2 + 2 sqrt(I1 I2) gamma cos(2 pi (fx x + fy y) + dphi)
 * fx, fy are fringe frequencies in cycles/pixel.
 */
export function twoBeam2D(dimX, dimY, params = {}, coordinates) {
  const q=prepareTwoBeam(params),out=field(dimX,dimY);
  const flat=coordinates?coordinatesAreFlat(coordinates.xIndices,coordinates.yIndices,dimX,dimY):false;
  for(let row=0;row<dimY;row++)for(let col=0;col<dimX;col++) {
    const i=row*dimX+col;
    const x=coordinates?coordinates.xIndices[flat?i:col]:col-(dimX-1)/2;
    const y=coordinates?coordinates.yIndices[flat?i:row]:row-(dimY-1)/2;
    out.real[i]=twoBeamSample(x,y,q);
  }
  return out;
}

/**
 * Siemens star: hard-edged radial spokes, I = 0.5 (1 + C sgn(cos(N theta / 2)))
 * inside the diameter, zero outside.
 */
export function siemensStar2D(dimX, dimY, params = {}, coordinates) {
  return radialTarget2D('siemens-star', dimX, dimY, params, coordinates);
}

/** Smooth radial cosine with spokeCount complete cycles. */
export function spokeTarget2D(dimX, dimY, params = {}, coordinates) {
  return radialTarget2D('spoke-target', dimX, dimY, params, coordinates);
}

function radialTarget2D(type, dimX, dimY, params, coordinates) {
  const p = radialTargetParameters(type, params, { dimX, dimY });
  const flat = coordinates ? coordinatesAreFlat(coordinates.xIndices, coordinates.yIndices, dimX, dimY) : false;
  const { cx, cy } = centeredCoords(dimX, dimY, p.centerX, p.centerY, coordinates);
  const out = field(dimX, dimY);
  for (let row = 0; row < dimY; row++) for (let col = 0; col < dimX; col++) {
    const i = row * dimX + col;
    const x = (coordinates ? coordinates.xIndices[flat ? i : col] : col) - cx;
    const y = (coordinates ? coordinates.yIndices[flat ? i : row] : row) - cy;
    out.real[i] = radialTargetSample(x, y, p, type === 'siemens-star');
  }
  return out;
}

/**
 * Gaussian-smoothed edge, point-sampled along the normal at `angle` degrees.
 */
export function slantedEdge2D(dimX, dimY, params = {}, coordinates) {
  const p = slantedEdgeParameters(params), direction = slantedEdgeDirection(p);
  const xs = coordinates?.xIndices, ys = coordinates?.yIndices;
  const flat = coordinates ? coordinatesAreFlat(xs, ys, dimX, dimY) : false;
  // Subtract the geometric midpoint first. Adding a very small offset to
  // the midpoint can round it away even when it spans the entire blur.
  const midX = (dimX - 1) / 2, midY = (dimY - 1) / 2;
  const out = field(dimX, dimY);
  for (let i = 0; i < dimX * dimY; i++) {
    const col = i % dimX, row = Math.floor(i / dimX);
    const x = coordinates ? xs[flat ? i : col] : col - midX;
    const y = coordinates ? ys[flat ? i : row] : row - midY;
    out.real[i] = slantedEdgeSample(x - p.centerX, y - p.centerY, p, direction);
  }
  return out;
}

/**
 * USAF 1951-style three-bar resolution chart (simplified). Renders `groups`
 * vertically stacked groups, each three horizontal bars whose width halves per
 * group, plus a matching set of vertical bars beside them.
 */
export function usafTarget2D(dimX, dimY, params = {}) {
  return usafTargetField(dimX,dimY,params);
}

// --- Turbulence phase screen (spectral method) -----------------------------

/**
 * Atmospheric turbulence phase screen via the FFT (spectral) method. White
 * complex Gaussian noise is filtered by the square root of the von Karman (or
 * Kolmogorov) power spectrum and inverse-transformed; the real part is the phase
 * screen in radians. Returns a real-valued field (imag all zero). dimX, dimY
 * must be powers of two.
 */
export function turbulence2D(dimX, dimY, params = {}) {
  const { shape, gain } = turbulenceShape(params);
  const q = prepareTurbulenceSpectrum(shape, dimX, dimY), rng = createRandom(q.p.seed);
  const specR = new Float64Array(dimX * dimY), specI = new Float64Array(specR.length);
  // Only the weights are even in both frequencies. Mirror one quadrant
  // in the real workspace before drawing independent Gaussian coefficients.
  for (let row = 0; row <= dimY / 2; row++) {
    const start = row * dimX;
    for (let col = 0; col <= dimX / 2; col++) {
      specR[start + col] = turbulenceWeight(col / dimX, row / dimY, q);
    }
    for (let col = 1; col < dimX / 2; col++) {
      specR[start + dimX - col] = specR[start + col];
    }
    if (row > 0 && row < dimY / 2) {
      specR.copyWithin((dimY - row) * dimX, start, start + dimX);
    }
  }
  // Preserve the seeded order, including the two discarded DC draws.
  for (let i = 0; i < specR.length; i++) {
    const amplitude = specR[i];
    specR[i] = amplitude * rng.nextGaussian();
    specI[i] = amplitude * rng.nextGaussian();
  }

  const screen = fft2DInverse(specR, specI, dimY, dimX);
  // Real part is the phase screen; scale by N for the unnormalized spectrum sum.
  // The inverse result is exclusively owned here and can become the output.
  const scale = dimX * dimY * gain;
  for (let i = 0; i < screen.real.length; i++) screen.real[i] *= scale;
  screen.imag.fill(0);
  return screen;
}
