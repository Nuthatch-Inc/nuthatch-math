/**
 * partialCoherence.js - Partial spatial coherence.
 *
 *   van Cittert-Zernike: the complex degree of coherence between two points is
 *   the normalized Fourier transform of the (incoherent) source intensity:
 *       mu(dx,dy) = FT{ I_source } / I_total
 *   A point source gives |mu| = 1 everywhere (fully coherent); a wide source
 *   gives mu concentrated near zero shift (nearly incoherent).
 *
 *   Abbe imaging: a partially coherent image is the source-weighted sum of
 *   coherent images, one per illumination direction (source point):
 *       I(x) = sum_s S(s) | IFFT{ P(f) * FFT[ o(x) e^{j2pi f_s . x} ] } |^2
 *   With a single on-axis point this reduces to coherent imaging; with a wide
 *   source it approaches incoherent imaging.
 *
 * Arrays are row-major Float64Arrays of length rows*cols. The pupil P is a
 * centered (frequency-domain) coherent transfer function.
 */

import { fft2DInPlace, ifftshift2D } from './opticsFFT.js';
import { fftOutputOrigin2D } from '../coordinateOrder2D.js';
import { imageFromNaturalTransfer } from './psfOtfMtf.js';
import { CompensatedSum } from '../sampleStatistics.js';
import { binaryExponent } from '../../math/binaryParts.js';
import { gcd } from '../../math/gcd.js';

// Shift, normalize and round at the final write. A field of isolated
// points can repeat well before the image edge. Compute one period, then
// double the filled span until the row (or the image) is complete.
function repeatSpan(real, imag, start, length, end) {
  for (let size = length; size < end; size *= 2) {
    const stop = start + Math.min(size, end - size);
    real.copyWithin(start + size, start, stop);
    imag.copyWithin(start + size, start, stop);
  }
}

function coherenceOutput(spec, total, rows, cols, origin, Output, height = rows, width = cols) {
  const reuse = Output === Float64Array && !origin.x && !origin.y && width === cols && height === rows;
  const real = reuse ? spec.real : new Output(rows * cols);
  const imag = reuse ? spec.imag : new Output(rows * cols);
  const x0 = (cols - origin.x) % width;
  for (let y = 0; y < height; y++) {
    const row = (y + rows - origin.y) % height * width;
    const start = y * cols;
    let x = x0;
    for (let i = start; i < start + width; i++) {
      real[i] = spec.real[row + x] / total;
      imag[i] = spec.imag[row + x] / total;
      if (++x === width) x = 0;
    }
    repeatSpan(real, imag, start, width, cols);
  }
  repeatSpan(real, imag, 0, height * cols, rows * cols);
  // Restore the uniform background only at the true zero baseline.
  const dc = origin.y * cols + origin.x;
  real[dc] = 1;
  imag[dc] = 0;
  return { real, imag };
}

// At a given baseline the three sources may be equally spaced in phase
// even if their positions are translated or lie on different rows. Sum
// all three at that baseline together so no extra image pass is needed.
function sumThreePoints([a, b, c], stride, width, cosine, negativeSine, real, imag) {
  const period = cosine.length, third = period / 3;
  const da = a.dx / stride, db = b.dx / stride, dc = c.dx / stride;
  for (let y = 0, row = 0; row < real.length; y++, row += width) {
    let p = y * (a.dy / stride) % period;
    let q = y * (b.dy / stride) % period;
    let r = y * (c.dy / stride) % period;
    for (let i = row; i < row + width; i++) {
      // Check that q - p and r - q are the same signed third turn.
      // The three unit phasors then sum to zero. Subtracting the median
      // intensity leaves just the differences, even for a one-step edit.
      const gap = Math.abs(p - q);
      const thirds = (gap === third || gap === 2 * third) && (p + r - 2 * q) % period === 0;
      const common = thirds ? b.intensity : 0;
      const u = a.intensity - common, v = b.intensity - common, w = c.intensity - common;
      real[i] += u * cosine[p] + v * cosine[q] + w * cosine[r];
      imag[i] += u * negativeSine[p] + v * negativeSine[q] + w * negativeSine[r];
      p += da;
      q += db;
      r += dc;
      if (p >= period) p -= period;
      if (q >= period) q -= period;
      if (r >= period) r -= period;
    }
  }
}

// For the point sources in the handbook, the DFT is a short sum of
// phasors. Count phase in integer steps so that opposite rays cancel
// exactly, including where neither coordinate alone gives a quarter turn.
function pointCoherence(source, indices, rows, cols, origin, scale, pedestal, Output) {
  const n = rows * cols;
  let xStride = n, yStride = n;
  const total = new CompensatedSum();
  total.add((pedestal / scale) * n);
  const points = indices.map(i => {
    const dx = (i % cols + cols - origin.x) % cols * rows;
    const dy = (Math.floor(i / cols) + rows - origin.y) % rows * cols;
    xStride = gcd(xStride, dx);
    yStride = gcd(yStride, dy);
    const intensity = (source[i] - pedestal) / scale;
    total.add(intensity);
    return { dx, dy, intensity };
  });
  // A pair at ±(width/16, height/16) needs only sixteen roots on any
  // grid. Fold each component onto the same sine arc before rounding.
  const stride = gcd(xStride, yStride), period = n / stride;
  const width = n / xStride, height = n / yStride;
  const cosine = new Float64Array(period), negativeSine = new Float64Array(period);
  // q spans four quarter turns. cos(t + π/2) = −sin(t).
  const cos = q => {
    const step = Math.abs(q - 2 * period) - period;
    // Preserve sin(±π/6) exactly when only one component cancels.
    if (3 * Math.abs(step) === period) return Math.sign(step) * 0.5;
    return Math.sin(step / period * (Math.PI / 2));
  };
  for (let k = 0; k < period; k++) {
    cosine[k] = cos(4 * k);
    negativeSine[k] = cos((4 * k + period) % (4 * period));
  }

  const real = new Float64Array(width * height), imag = new Float64Array(width * height);
  // Accumulate the two bright sources before a faint third source.
  points.sort((a, b) => b.intensity - a.intensity);
  if (points.length === 3) {
    sumThreePoints(points, stride, width, cosine, negativeSine, real, imag);
  } else {
    for (const point of points) {
      const du = point.dx / stride, dv = point.dy / stride;
      let start = 0;
      for (let row = 0; row < real.length; row += width) {
        let phase = start;
        for (let i = row; i < row + width; i++) {
          real[i] += point.intensity * cosine[phase];
          imag[i] += point.intensity * negativeSine[phase];
          phase += du;
          if (phase >= period) phase -= period;
        }
        start += dv;
        if (start >= period) start -= period;
      }
    }
  }
  return coherenceOutput({ real, imag }, total.value(), rows, cols, origin, Output, height, width);
}

// At integer quarter-turn baselines every sample contributes ±I or ±iI.
// Accumulating sixteen residue classes while scaling the input preserves
// small terms which would otherwise be lost against cancelling large ones.
function quarterTurns(spec, groups, rows, cols, xOnlyZero, yOnlyZero) {
  for (let v = 0; v < 4; v++) for (let u = 0; u < 4; u++) {
    const x = u * cols / 4, y = v * rows / 4;
    if (!Number.isInteger(x) || !Number.isInteger(y) || (xOnlyZero && x) || (yOnlyZero && y)) continue;
    const re = new CompensatedSum(), im = new CompensatedSum();
    for (let g = 0; g < 16; g++) {
      const angle = (u * (g & 3) + v * (g >> 2)) & 3;
      const axis = angle & 1 ? im : re;
      const sign = angle === 1 || angle === 2 ? -1 : 1;
      axis.add(sign * groups[g].sum);
      axis.add(sign * groups[g].correction);
    }
    // If the entire source lies on an axis, the coherence is constant
    // along perpendicular baselines, including between quarter turns.
    for (let j = y; j < rows; j += yOnlyZero ? 1 : rows) for (let i = x; i < cols; i += xOnlyZero ? 1 : cols) {
      spec.real[j * cols + i] = re.value();
      spec.imag[j * cols + i] = im.value();
    }
  }
}

// The odd part of a real source is the only contributor to its imaginary
// spectrum. Stop comparing pairs once ordinary FFT precision suffices.
const ODD_THRESHOLD = 2 ** -12;
function oddDifferencePeak(values, rows, cols) {
  let peak = 0;
  for (let y = 0; y <= rows / 2; y++) {
    const row = y * cols, opposite = (y ? rows - y : 0) * cols;
    for (let x = 0; x < cols; x++) {
      const delta = Math.abs(values[row + x] - values[opposite + (x ? cols - x : 0)]);
      if (delta >= ODD_THRESHOLD) return delta;
      peak = Math.max(peak, delta);
    }
  }
  return peak;
}

function oddTransform(values, rows, cols, scale) {
  const difference = new Float64Array(values.length);
  for (let y = 0; y < rows; y++) {
    const row = y * cols, opposite = (y ? rows - y : 0) * cols;
    for (let x = 0; x < cols; x++) {
      difference[row + x] = (values[row + x] - values[opposite + (x ? cols - x : 0)]) / scale;
    }
  }
  return fft2DInPlace(difference, new Float64Array(values.length), rows, cols).imag;
}

/**
 * van Cittert-Zernike complex coherence from a source intensity map.
 * Returns { real, imag }, with mu(0)=1. Input/output are centered by default;
 * raw-array callers can request natural order for both. An explicit yAxisMode
 * locates both origins in framebuffer rows. Source must be finite,
 * nonnegative and have positive total power; zero-source coherence is undefined.
 */
export function vanCittertZernike(sourceIntensity, rows, cols, { zeroCentered = true, yAxisMode, forUpload = false } = {}) {
  const N = rows * cols;
  const Output = forUpload ? Float32Array : Float64Array;
  if (!Number.isSafeInteger(rows) || rows < 1 || !Number.isSafeInteger(cols) || cols < 1 || sourceIntensity.length !== N) {
    throw new RangeError('Source intensity must match rows × columns');
  }
  let minimum = Infinity, maximum = 0;
  for (let i = 0; i < N; i++) {
    const value = sourceIntensity[i];
    if (!Number.isFinite(value) || value < 0) throw new RangeError('Source intensity must be finite and nonnegative');
    minimum = Math.min(minimum, value);
    maximum = Math.max(maximum, value);
  }
  if (maximum === 0) throw new RangeError('Coherence is undefined for a source with zero total intensity');
  const scale = 2 ** binaryExponent(maximum);
  // A nearly uniform pedestal affects only DC. Subtraction is exact when
  // the intensities differ by at most a factor of two.
  const pedestal = minimum >= maximum / 2 ? minimum : 0;
  // Source position and baseline use the same origin. Reversing both vertical
  // directions leaves their product in the Fourier exponent unchanged.
  const origin = fftOutputOrigin2D(cols, rows, zeroCentered, yAxisMode);
  if (minimum === maximum) {
    const real = new Output(N);
    real[origin.y * cols + origin.x] = 1;
    return { real, imag: new Output(N) };
  }
  // Count departures from the common background. With more than three
  // illuminated sites the FFT avoids another pass per source.
  const points = [];
  for (let i = 0; i < N && points.length <= 3; i++) {
    if (sourceIntensity[i] !== pedestal) points.push(i);
  }
  if (points.length <= 3) return pointCoherence(sourceIntensity, points, rows, cols, origin, scale, pedestal, Output);
  const natural = new Float64Array(N);
  const groups = Array.from({ length: 16 }, () => new CompensatedSum());
  let xOnlyZero = true, yOnlyZero = true;
  for (let y = 0; y < rows; y++) {
    const row = (y + origin.y) % rows * cols;
    for (let x = 0; x < cols; x++) {
      const value = sourceIntensity[row + (x + origin.x) % cols];
      if (value === 0) continue;
      natural[y * cols + x] = (value - pedestal) / scale;
      groups[(y & 3) * 4 + (x & 3)].add(value / scale);
      if (x) xOnlyZero = false;
      if (y) yOnlyZero = false;
    }
  }
  const peak = oddDifferencePeak(natural, rows, cols);
  const odd = peak > 0 && peak < ODD_THRESHOLD ? oddTransform(natural, rows, cols, peak) : null;
  const spec = fft2DInPlace(natural, new Float64Array(N), rows, cols);
  if (odd) {
    for (let i = 0; i < N; i++) spec.imag[i] = odd[i] * peak / 2;
  }
  quarterTurns(spec, groups, rows, cols, xOnlyZero, yOnlyZero);
  if (peak === 0) spec.imag.fill(0);
  return coherenceOutput(spec, spec.real[0], rows, cols, origin, Output);
}

/**
 * Abbe partially-coherent image.
 * @param {Float64Array} objReal object transmission, real part
 * @param {Float64Array} objImag object transmission, imaginary part
 * @param {Float64Array} pupilReal centered coherent transfer function, real
 * @param {Float64Array} pupilImag centered coherent transfer function, imag
 * @param {number} rows
 * @param {number} cols
 * @param {Array<{fx:number,fy:number,weight:number}>} sourcePoints illumination
 *   directions in cycles/pixel with weights.
 * @returns {Float64Array} image intensity (non-negative), source-weighted mean.
 */
export function abbeImage(objReal, objImag, pupilReal, pupilImag, rows, cols, sourcePoints) {
  const N = rows * cols;
  let weightScale = 0;
  for (const {fx, fy, weight} of sourcePoints) {
    if (!Number.isFinite(fx) || !Number.isFinite(fy) || !Number.isFinite(weight) || weight < 0) {
      throw new RangeError('Source directions must be finite and weights finite and nonnegative');
    }
    weightScale = Math.max(weightScale, weight);
  }
  if (weightScale === 0) throw new RangeError('Abbe imaging needs positive total source weight');
  const Pr = ifftshift2D(pupilReal, rows, cols);
  const Pi = ifftshift2D(pupilImag, rows, cols);
  const image = new Float64Array(N);
  let wTotal = 0;

  const tiltR = new Float64Array(N);
  const tiltI = new Float64Array(N);
  const cx = (cols - 1) / 2;
  const cy = (rows - 1) / 2;

  for (const { fx, fy, weight: rawWeight } of sourcePoints) {
    if (rawWeight === 0) continue;
    const weight = rawWeight / weightScale;
    wTotal += weight;
    // Illuminate: multiply object by tilt phase exp(j 2pi (fx x + fy y)).
    for (let r = 0; r < rows; r++) {
      const y = r - cy;
      for (let c = 0; c < cols; c++) {
        const x = c - cx;
        const ph = 2 * Math.PI * (fx * x + fy * y);
        const cph = Math.cos(ph);
        const sph = Math.sin(ph);
        const idx = r * cols + c;
        // (objReal + j objImag) * (cph + j sph)
        tiltR[idx] = objReal[idx] * cph - objImag[idx] * sph;
        tiltI[idx] = objReal[idx] * sph + objImag[idx] * cph;
      }
    }
    // Each illumination direction needs a distinct field. Share the audited
    // coherent imaging kernel and prepare the pupil only once for all sources.
    const { intensity } = imageFromNaturalTransfer(tiltR, tiltI, Pr, Pi, rows, cols);
    for (let i = 0; i < N; i++) image[i] += weight * intensity[i];
  }

  if (wTotal > 0) for (let i = 0; i < N; i++) image[i] /= wTotal;
  return image;
}

/**
 * Build a filled circular source of illumination directions within radius
 * `sigmaFreq` (cycles/pixel), on a grid of spacing `step`.
 */
export function circularSource(sigmaFreq, step = sigmaFreq / 3 || 0.01) {
  if (!Number.isFinite(sigmaFreq) || sigmaFreq < 0 || !Number.isFinite(step) || step <= 0) {
    throw new RangeError('Source radius must be finite and nonnegative; step must be finite and positive');
  }
  const points = [];
  const n = Math.max(1, Math.ceil(sigmaFreq / step));
  // Bound this convenience grid before allocating source records or entering a
  // potentially unbounded loop. This limit is not an optical cutoff.
  if ((2 * n + 1) ** 2 > 65536) throw new RangeError('Source sampling grid exceeds 65536 candidate points');
  for (let iy = -n; iy <= n; iy++) {
    for (let ix = -n; ix <= n; ix++) {
      const fx = ix * step;
      const fy = iy * step;
      if (Math.hypot(fx, fy) <= sigmaFreq * (1 + 4 * Number.EPSILON)) points.push({ fx, fy, weight: 1 });
    }
  }
  return points;
}
