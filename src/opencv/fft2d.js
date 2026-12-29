/**
 * OpenCV 2D FFT Module
 *
 * Provides 2D FFT operations using OpenCV.js WASM.
 * Supports normalization and zero-centered signals.
 *
 * Usage:
 *   import { initOpenCVFFT, fft2D, ifft2D, isOpenCVFFTAvailable } from './fft2d.js';
 *
 *   await initOpenCVFFT();  // Load OpenCV.js
 *
 *   const result = fft2D(realIn, imagIn, realOut, imagOut, rows, cols, {
 *     zeroCentered: true,
 *     normalization: NORMALIZE_ROOT_N
 *   });
 */

import { binary64Units, binary64UnitDivider } from '../math/binaryParts.js';
import { getOpenCV, isOpenCVLoaded, getCachedOpenCV } from './opencv-loader.js';

// Normalization constants (match FFT1D.js)
export const NORMALIZE_ROOT_N = 0;  // Divide by √(rows*cols)
export const NORMALIZE_N = 1;       // Divide by rows*cols
export const NORMALIZE_NONE = 2;    // No normalization

let initPromise = null;
let shiftWorkspace = null;
let matrixWorkspace = null;

function disposeMatrixWorkspace() {
  if (!matrixWorkspace) return;
  const { input, output } = matrixWorkspace;
  matrixWorkspace = null;
  input.delete();
  output.delete();
}

function getMatrixWorkspace(cv, rows, cols) {
  if (matrixWorkspace?.cv === cv && matrixWorkspace.rows === rows && matrixWorkspace.cols === cols) return matrixWorkspace;
  disposeMatrixWorkspace();
  const input = new cv.Mat(rows, cols, cv.CV_64FC2);
  try {
    const output = new cv.Mat(rows, cols, cv.CV_64FC2);
    matrixWorkspace = { cv, input, output, rows, cols };
    return matrixWorkspace;
  } catch (error) {
    input.delete();
    throw error;
  }
}

// Transforms are synchronous; this storage never escapes to a caller.
function getShiftWorkspace(size) {
  if (!shiftWorkspace || shiftWorkspace.real.length !== size) {
    shiftWorkspace = { real: new Float64Array(size), imag: new Float64Array(size) };
  }
  return shiftWorkspace;
}

export function disposeOpenCVFFTWorkspace() {
  shiftWorkspace = null;
  disposeMatrixWorkspace();
}

/**
 * Initialize OpenCV for FFT operations.
 * @returns {Promise<boolean>} Whether OpenCV is ready
 */
export function initOpenCVFFT() {
  if (isOpenCVLoaded()) return Promise.resolve(true);

  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      await getOpenCV();
      return true;
    } catch (err) {
      return false;
    }
  })().finally(() => { initPromise = null; });

  return initPromise;
}

/**
 * Check if OpenCV FFT is available.
 * @returns {boolean}
 */
export function isOpenCVFFTAvailable() {
  return isOpenCVLoaded();
}

/**
 * Move index zero to floor(N/2) on each axis (fftshift).
 * Use ifftShift2DInto to move centered data back to corner indexing.
 *
 * @param {Float64Array} real - Real part (row-major)
 * @param {Float64Array} imag - Imaginary part
 * @param {number} rows
 * @param {number} cols
 * @returns {{ real: Float64Array, imag: Float64Array }}
 */
export function fftShift2D(real, imag, rows, cols) {
  const shifted = { real: new Float64Array(rows * cols), imag: new Float64Array(rows * cols) };
  fftShift2DInto(real, imag, rows, cols, shifted);
  return shifted;
}

// Caller-owned destinations must be disjoint from the source arrays.
export function fftShift2DInto(real, imag, rows, cols, shifted) {
  shift2DInto(real, imag, rows, cols, shifted, Math.floor(rows / 2), Math.floor(cols / 2));
}

export function ifftShift2DInto(real, imag, rows, cols, shifted) {
  shift2DInto(real, imag, rows, cols, shifted, Math.ceil(rows / 2), Math.ceil(cols / 2));
}

export function shift2DInto(real, imag, rows, cols, shifted, rowOffset, colOffset) {
  const { real: shiftedReal, imag: shiftedImag } = shifted;
  // A signed shift wraps on each axis. Walk the destination row in order.
  let destRow = ((rowOffset % rows) + rows) % rows;
  const firstCol = ((colOffset % cols) + cols) % cols;
  for (let r = 0; r < rows; r++) {
    const sourceStart = r * cols, destStart = destRow * cols;
    let destCol = firstCol;
    for (let c = 0; c < cols; c++) {
      shiftedReal[destStart + destCol] = real[sourceStart + c];
      shiftedImag[destStart + destCol] = imag[sourceStart + c];
      destCol++;
      if (destCol === cols) destCol = 0;
    }
    destRow++;
    if (destRow === rows) destRow = 0;
  }
}

// The default is ordinary array centering. Accumulator/chain callers explicitly
// supply the framebuffer origin, whose y index differs on even-height images.
function resolveShiftOrigin(rows, cols, origin) {
  const x = origin?.x ?? Math.floor(cols / 2), y = origin?.y ?? Math.floor(rows / 2);
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= cols || y < 0 || y >= rows) {
    throw new RangeError('FFT origin must be an integer position inside the grid');
  }
  return { x, y };
}

// OpenCV sums before applying DFT_SCALE. Separate a large common offset from
// the small variation in that channel. Only the DC coefficient needs it back.
function removeLargeOffset(data, channel, limit) {
  const offset = data[channel];
  if (!Number.isFinite(offset) || Math.abs(offset) < limit) return 0;
  for (let i = channel + 2; i < data.length; i += 2) {
    // This bound keeps the residual sum in range and every sample within a
    // factor of two of the offset, so the subtraction is exact in Float64.
    if (!(Math.abs(data[i] - offset) <= limit / 2)) return 0;
  }
  for (let i = channel; i < data.length; i += 2) data[i] -= offset;
  return offset;
}

// A repeating 2 × 2 tile has only DC and Nyquist terms. They are real
// sums and differences in either transform direction. Sum these four
// samples exactly so a large alternating component cannot hide a weak one.
function tileModes(data, maskX, rowStep, gain) {
  const a = data[0], b = data[maskX], c = data[rowStep], d = data[rowStep + maskX];
  if (![a, b, c, d].every(Number.isFinite)) return null;
  if (a === b && a === c && a === d) return [a * gain, 0, 0, 0];

  const [p, q, r, s] = [a, b, c, d].map(binary64Units);
  // The product is in squared units of 2⁻¹⁰⁷⁴. Divide the sum by four
  // and return to single units before rounding to Float64.
  const multiplier = binary64Units(gain);
  const average = binary64UnitDivider(4n << 1074n);
  const scale = total => average(total * multiplier);
  return [scale(p + q + r + s), scale(p - q + r - s),
    scale(p + q - r - s), scale(p - q - r + s)];
}

// Filtering out the entire pattern must leave exact zeros. A tiny
// remainder becomes a full-contrast image after peak normalization.
function writeEndpointField(realIn, imagIn, realOut, imagOut, rows, cols, origin, gain) {
  // An odd axis has no Nyquist bin. Its mask selects only the first
  // sample. An even axis selects by parity.
  const maskX = cols % 2 === 0 ? 1 : 0, maskY = rows % 2 === 0 ? 1 : 0;
  // Sparse pupils often start with many rows of zeros. Probe the middle first.
  const cy = Math.floor(rows / 2), cx = Math.floor(cols / 2);
  const row = cy * cols, ref = (cy & maskY) * cols;
  const center = row + cx, sample = ref + (cx & maskX);
  if (realIn[center] !== realIn[sample] || imagIn[center] !== imagIn[sample] ||
      realIn[row] !== realIn[ref] || imagIn[row] !== imagIn[ref]) return false;
  for (let j = 0; j < rows; j++) {
    const first = (j & maskY) * cols;
    for (let i = 0, k = j * cols; i < cols; i++, k++) {
      const t = first + (i & maskX);
      if (realIn[k] !== realIn[t] || imagIn[k] !== imagIn[t]) return false;
    }
  }
  // Read both channels before writing. A shift of one pixel flips the
  // sign of the corresponding Nyquist term.
  const x = origin?.x ?? 0, y = origin?.y ?? 0;
  const modes = data => tileModes(data, maskX, maskY * cols, gain);
  const re = modes(realIn), im = modes(imagIn);
  if (!re || !im) return false;
  const nx = (x + cx) % cols, ny = (y + cy) % rows;
  const sx = x % 2 ? -1 : 1, sy = y % 2 ? -1 : 1;
  const write = (out, values) => {
    out.fill(0, 0, rows * cols);
    out[y * cols + x] = values[0];
    if (values[1]) out[y * cols + nx] = sx * values[1];
    if (values[2]) out[ny * cols + x] = sy * values[2];
    if (values[3]) out[ny * cols + nx] = sx * sy * values[3];
  };
  write(realOut, re);
  write(imagOut, im);
  return true;
}

// OpenCV operates on interleaved double-precision data. Finish scaling
// before writing the caller's arrays, which may have lower precision.
function transform2D(realIn, imagIn, realOut, imagOut, rows, cols, options, inverse, realMask = null) {
  const cv = getCachedOpenCV();
  if (!cv) throw new Error('OpenCV not initialized. Call initOpenCVFFT() first.');
  const { zeroCentered = false, normalization = NORMALIZE_NONE } = options;
  const size = rows * cols;
  const origin = zeroCentered ? resolveShiftOrigin(rows, cols, options.origin) : null;
  const unitary = normalization === NORMALIZE_ROOT_N;
  // Historically an unknown inverse mode uses 1/N and an unknown forward mode uses 1.
  const scaled = normalization === NORMALIZE_N || (inverse && !unitary && normalization !== NORMALIZE_NONE);
  const root = unitary ? Math.sqrt(size) : 1;
  const gain = unitary ? root : scaled ? 1 : size;
  if (!realMask && writeEndpointField(realIn, imagIn, realOut, imagOut, rows, cols, origin, gain)) return true;
  const shifted = origin ? getShiftWorkspace(size) : null;
  if (shifted) {
    shift2DInto(realIn, imagIn, rows, cols, shifted, -origin.y, -origin.x);
    realIn = shifted.real;
    imagIn = shifted.imag;
  }
  try {
    const { input, output } = getMatrixWorkspace(cv, rows, cols);
    const inputData = input.data64F;
    if (realMask) {
      // Multiply while packing into the existing native input. This keeps
      // the unfiltered spectrum intact without a separate product array.
      for (let i = 0; i < size; i++) {
        inputData[i * 2] = realIn[i] * realMask[i];
        inputData[i * 2 + 1] = imagIn[i] * realMask[i];
      }
    } else {
      for (let i = 0; i < size; i++) {
        inputData[i * 2] = realIn[i];
        inputData[i * 2 + 1] = imagIn[i];
      }
    }

    const limit = Number.MAX_VALUE / size;
    const realOffset = (scaled || unitary) ? removeLargeOffset(inputData, 0, limit) : 0;
    const imagOffset = (scaled || unitary) ? removeLargeOffset(inputData, 1, limit) : 0;
    const flags = cv.DFT_COMPLEX_OUTPUT | (inverse ? cv.DFT_INVERSE : 0) | (scaled ? cv.DFT_SCALE : 0);
    cv.dft(input, output, flags);
    const data = output.data64F;
    const scale = 1 / root;
    const real = shifted?.real ?? realOut, imag = shifted?.imag ?? imagOut;
    if (realMask) {
      for (let i = 0; i < size; i++) real[i] = data[i * 2] * scale;
    } else {
      for (let i = 0; i < size; i++) {
        real[i] = data[i * 2] * scale;
        imag[i] = data[i * 2 + 1] * scale;
      }
    }
    // Reconstruct the mean before applying unitary gain: offset * root alone
    // can overflow even when the complete DC coefficient is representable.
    if (realOffset) real[0] = (realOffset + (scaled ? data[0] : data[0] / size)) * root;
    if (!realMask && imagOffset) imag[0] = (imagOffset + (scaled ? data[1] : data[1] / size)) * root;
    if (shifted) shift2DInto(real, imag, rows, cols, { real: realOut, imag: imagOut }, origin.y, origin.x);
    return true;
  } catch (error) {
    disposeOpenCVFFTWorkspace();
    throw error;
  }
}

/**
 * Row-major complex DFT. The caller owns both output channels; input and
 * output may alias. An optional centered origin defaults to floor(size/2)
 * on each axis. Normalization is NONE, ROOT_N, or N in either direction.
 */
export function fft2D(realIn, imagIn, realOut, imagOut, rows, cols, options = {}) {
  return transform2D(realIn, imagIn, realOut, imagOut, rows, cols, options, false);
}

/** Inverse DFT with the same origin, normalization and output ownership as fft2D. */
export function ifft2D(realIn, imagIn, realOut, imagOut, rows, cols, options = {}) {
  return transform2D(realIn, imagIn, realOut, imagOut, rows, cols, options, true);
}

/**
 * Real part of the unitary inverse of an unshifted, masked spectrum.
 * A real even mask preserves the conjugate symmetry of a real input.
 * Only the final, scaled samples are written at the caller's precision.
 */
export function ifftMaskedReal2D(realIn, imagIn, mask, realOut, rows, cols) {
  if (mask?.length !== rows * cols) throw new RangeError('Mask must match the spectrum');
  return transform2D(realIn, imagIn, realOut, null, rows, cols,
    { normalization: NORMALIZE_ROOT_N }, true, mask);
}

/**
 * Compute 2D FFT with default options (convenience function).
 * Uses NORMALIZE_NONE for raw DFT behavior.
 *
 * @param {Float64Array} realIn
 * @param {Float64Array} imagIn
 * @param {Float64Array} realOut
 * @param {Float64Array} imagOut
 * @param {number} rows
 * @param {number} cols
 */
export function fft2DRaw(realIn, imagIn, realOut, imagOut, rows, cols) {
  return fft2D(realIn, imagIn, realOut, imagOut, rows, cols, { normalization: NORMALIZE_NONE });
}

/**
 * Compute 2D IFFT with default options (convenience function).
 * Uses NORMALIZE_NONE for raw DFT behavior (no automatic 1/N scaling).
 *
 * @param {Float64Array} realIn
 * @param {Float64Array} imagIn
 * @param {Float64Array} realOut
 * @param {Float64Array} imagOut
 * @param {number} rows
 * @param {number} cols
 */
export function ifft2DRaw(realIn, imagIn, realOut, imagOut, rows, cols) {
  return ifft2D(realIn, imagIn, realOut, imagOut, rows, cols, { normalization: NORMALIZE_NONE });
}
