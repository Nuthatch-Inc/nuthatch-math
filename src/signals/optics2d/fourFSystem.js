/**
 * fourFSystem.js - 4f optical processor. Two lenses of focal length f separated
 * by 2f; the input field sits in the front focal plane, the pupil/filter sits in
 * the shared Fourier plane, and the image forms in the back focal plane.
 *
 *   image = F{ F{object} * P }
 *
 * Two forward Fourier transforms reproduce the object with inversion (parity).
 * With P = 1 the output equals the point-reflected input. A centered pupil P is
 * applied in the Fourier plane (low-pass, high-pass, phase contrast, etc.).
 *
 * Fields are row-major Float64Arrays of length rows*cols. The pupil is given as
 * a centered complex mask (real, imag); a real amplitude mask passes imag = 0.
 */

import { sourceSpectrum, filterPlanes } from './opticalSpectrum.js';
import { assertPupilRadius } from './fourFDefinition.js';
import { createFFT2DTransform, fft2DForward, fftshift2D, ifftshift2D } from './opticsFFT.js';
import { binaryExponent, squaredNormResidual } from '../../math/binaryParts.js';
import { sampleMean } from '../sampleStatistics.js';
import { supportsFFT1D } from '../fftDimension.js';

/**
 * @param {Float64Array} real input field, real part
 * @param {Float64Array} imag input field, imaginary part
 * @param {number} rows
 * @param {number} cols
 * @param {object} [pupil] centered filter { real, imag } of length rows*cols.
 *   Omit for an ideal P = 1 system.
 * @param {{x:number,y:number}} [imageShift] Cyclic translation of the final
 *   image in array indices. The Fourier-plane field uses the input array order.
 * @returns {{ real, imag, fourierReal, fourierImag }} output field plus the
 *   centered Fourier-plane field (after the pupil) for inspection.
 */
export function fourFSystem(real, imag, rows, cols, pupil = null, imageShift) {
  const N = rows * cols;
  // Fourier plane (centered).
  const spec = fft2DForward(real, imag, rows, cols);
  const fr = fftshift2D(spec.real, rows, cols);
  const fi = fftshift2D(spec.imag, rows, cols);

  // Apply the centered pupil.
  if (pupil) {
    const pr = pupil.real;
    const pi = pupil.imag || null;
    for (let i = 0; i < N; i++) {
      const ar = fr[i];
      const ai = fi[i];
      const br = pr[i];
      const bi = pi ? pi[i] : 0;
      fr[i] = ar * br - ai * bi;
      fi[i] = ar * bi + ai * br;
    }
  }

  // Second lens: forward transform of the (de-shifted) Fourier field, then
  // normalize by N so that P = 1 returns the input exactly (point-reflected).
  const back = fft2DForward(ifftshift2D(fr, rows, cols), ifftshift2D(fi, rows, cols), rows, cols);
  const inv = 1 / N;
  for (let i = 0; i < N; i++) {
    back.real[i] *= inv;
    back.imag[i] *= inv;
  }
  const shifted = imageShift?.x || imageShift?.y;
  return {
    real: shifted ? fftshift2D(back.real, rows, cols, imageShift) : back.real,
    imag: shifted ? fftshift2D(back.imag, rows, cols, imageShift) : back.imag,
    fourierReal: fr, fourierImag: fi,
  };
}

/**
 * Periodic point reflection about the given array sample (default: row 0, column 0).
 */
export function pointReflect(data, rows, cols, origin, Output = Float64Array, mean = 0) {
  const out = new Output(rows * cols);
  const shiftY = (2 * (origin?.y ?? 0)) % rows;
  const shiftX = (2 * (origin?.x ?? 0)) % cols;
  for (let r = 0; r < rows; r++) {
    const sr = (rows + shiftY - r) % rows;
    for (let c = 0; c < cols; c++) {
      const sc = (cols + shiftX - c) % cols;
      out[r * cols + c] = data[sr * cols + sc] - mean;
    }
  }
  return out;
}

// Squared lattice distances are integers. Only a square rounded *up* to
// one of those integers can falsely include a whole frequency ring.
export function squaredBinLimit(radius) {
  assertPupilRadius(radius);
  const square = radius * radius;
  return Number.isSafeInteger(square) && !Number.isInteger(radius) &&
    squaredNormResidual(radius, 0, square, 0, square) < 0 ? square - 1 : Math.floor(square);
}

export function pupilCoversGrid(rows, cols, radius) {
  return Math.floor(cols / 2) ** 2 + Math.floor(rows / 2) ** 2 <= squaredBinLimit(radius);
}

// Count a centered pupil without allocating or transforming an image.
// On an even axis the most negative (Nyquist) bin has no positive partner.
export function countPupilBins(rows, cols, radius) {
  const limit = squaredBinLimit(radius);
  const short = Math.min(rows, cols), long = Math.max(rows, cols);
  const half = Math.floor(short / 2);
  if (limit >= half ** 2 + Math.floor(long / 2) ** 2) return rows * cols;
  let count = 0;
  for (let k = 0; k <= half && k*k <= limit; k++) {
    const length = Math.min(long, 2 * Math.floor(Math.sqrt(limit - k*k)) + 1);
    count += k === 0 || k*2 === short ? length : 2*length;
  }
  return count;
}

// Identity and reflection results must satisfy the same input contract
// as the FFT-backed filtered fields.
export function supportedOpticalField(real, imag, rows, cols) {
  const count = rows * cols;
  if (!supportsFFT1D(rows) || !supportsFFT1D(cols) || real?.length !== count || imag?.length !== count) return false;
  for (let i = 0; i < count; i++) {
    if (!Number.isFinite(real[i]) || !Number.isFinite(imag[i])) return false;
  }
  return true;
}

// A real, even disk filters the two channels independently. Scaling
// them separately keeps roundoff from a bright channel out of a weak one.
// A common level contributes only at DC. Subtract it when that subtraction
// is exact for every sample (all values within a factor of two).
function channelRange(data) {
  let min = Infinity, max = -Infinity;
  for (let i = 0; i < data.length; i++) {
    min = Math.min(min, data[i]);
    max = Math.max(max, data[i]);
  }
  const level = min >= max / 2 ? min : max <= min / 2 ? max : 0;
  const peak = Math.max(max - level, level - min);
  return { level, scale: peak === 0 ? 0 : 2 ** binaryExponent(peak) };
}

function scaledChannel(data, { level, scale }, out = new Float64Array(data.length)) {
  if (!scale) return out.fill(0);
  for (let i = 0; i < data.length; i++) out[i] = (data[i] - level) / scale;
  return out;
}

function scaledSpectrum(real, imag, transform, previous) {
  const a = channelRange(real), b = channelRange(imag);
  const re = scaledChannel(real, a, previous?.real);
  const im = scaledChannel(imag, b, previous?.imag);
  if (a.scale || b.scale) transform(re, im);
  return { real: re, imag: im, a, b };
}

// Natural FFT order places low frequencies at the two ends of each
// row. Each row of a centered disk translates to at most two spans.
export function maskDisk(real, imag, rows, cols, limit, highpass) {
  for (let y = 0; y < rows; y++) {
    const v = Math.min(y, rows - y);
    const width = limit - v * v;
    const x = width < 0 ? -1 : Math.min(Math.floor(cols / 2), Math.floor(Math.sqrt(width)));
    const row = y * cols, end = row + cols;
    const left = row + x + 1, right = end - Math.max(0, x);
    if (highpass) {
      if (x < 0) continue;
      real.fill(0, row, left);
      imag.fill(0, row, left);
      real.fill(0, right, end);
      imag.fill(0, right, end);
    } else if (left < right) {
      real.fill(0, left, right);
      imag.fill(0, left, right);
    }
  }
}

// The two forward transforms invert the image about array index zero.
// Translate by twice the selected origin to invert about that sample.
function diskOutput(data, channel, rows, cols, origin, highpass, Output) {
  const level = highpass ? 0 : channel.level;
  if (channel.scale === 0) return new Output(data.length).fill(level);
  const startX = (2 * (cols - origin.x)) % cols;
  const startY = (2 * (rows - origin.y)) % rows;
  const result = !startX && !startY && Output === Float64Array ? data : new Output(data.length);
  const norm = 1 / data.length;
  for (let r = 0; r < rows; r++) {
    const row = (r + startY) % rows * cols;
    let x = startX;
    for (let i = r * cols; i < (r + 1) * cols; i++) {
      result[i] = data[row + x] * norm * channel.scale + level;
      if (++x === cols) x = 0;
    }
  }
  return result;
}

// The editor only displays the image plane. Keep the full fourFSystem
// helper for callers inspecting the Fourier field or using complex masks.
export function fourFDiskImage(real, imag, rows, cols, radius, highpass, origin, Output = Float64Array, workspace) {
  const limit = squaredBinLimit(radius);
  if (limit === 0) {
    // The disk contains only DC. The complement removes the mean.
    const project = data => {
      const { level, scale } = channelRange(data);
      if (!scale) return new Output(data.length).fill(highpass ? 0 : level);
      // Compute the highpass mean relative to the common level. Rounding
      // the full mean near a bright background can erase the residual.
      const values = highpass && level ? scaledChannel(data, { level, scale: 1 }) : data;
      const mean = sampleMean(values);
      return highpass ? pointReflect(values, rows, cols, origin, Output, mean) : new Output(data.length).fill(mean);
    };
    return { real: project(real), imag: project(imag) };
  }
  const transform = createFFT2DTransform(rows, cols);
  const spectrum = sourceSpectrum(real, imag, rows, cols, transform, workspace, { prepare: scaledSpectrum });
  const { a, b } = spectrum;
  const { real: re, imag: im } = filterPlanes(spectrum, workspace);
  if (a.scale || b.scale) {
    maskDisk(re, im, rows, cols, limit, highpass);
    transform(re, im);
  }
  return {
    real: diskOutput(re, a, rows, cols, origin, highpass, Output),
    imag: diskOutput(im, b, rows, cols, origin, highpass, Output),
  };
}

/** Centered circular low-pass / high-pass pupil (real amplitude mask). */
export function circularPupil(rows, cols, radius, { highpass = false } = {}) {
  const limit = squaredBinLimit(radius);
  const real = new Float64Array(rows * cols);
  // Center frequency is an FFT bin, not the geometric midpoint between pixels.
  const cx = Math.floor(cols / 2);
  const cy = Math.floor(rows / 2);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const dx = c - cx;
      const dy = r - cy;
      const inside = dx * dx + dy * dy <= limit;
      real[r * cols + c] = (highpass ? !inside : inside) ? 1 : 0;
    }
  }
  return { real, imag: new Float64Array(rows * cols) };
}
