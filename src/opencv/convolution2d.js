/**
 * OpenCV 2D Convolution/Correlation Module
 *
 * Provides 2D convolution, correlation, and autocorrelation using OpenCV.js mulSpectrums.
 * Uses frequency-domain multiplication for efficiency (O(N² log N) vs O(N⁴) for direct).
 *
 * Algorithms (from WASM_FEATURES_WORKING_DOCUMENT.md):
 *
 * Convolution:
 *   f * g = IFFT(FFT(f) · FFT(g))
 *
 * Cross-Correlation:
 *   f ⋆ m = IFFT(FFT(f) · FFT(m)*)   where * = complex conjugate
 *
 * Autocorrelation:
 *   f ⋆ f = IFFT(|FFT(f)|²)
 *
 * Inputs and destinations are separate real and imaginary channels in row-major
 * order. Dimensions are (rows, cols). With zeroCentered: true, the origin
 * sits at (floor(rows/2), floor(cols/2)). NORMALIZE_N (default) yields the
 * circular sum. NORMALIZE_ROOT_N multiplies that sum by √N, NORMALIZE_NONE
 * by N, where N = rows * cols.
 *
 * Usage:
 *   import { initConvolution2D, convolve2D, correlate2D, autocorrelate2D } from './convolution2d.js';
 *
 *   await initConvolution2D();
 *
 *   convolve2D(signalReal, signalImag, filterReal, filterImag, outReal, outImag, rows, cols, options);
 */

import { getOpenCV, isOpenCVLoaded } from './opencv-loader.js';
import { fftShift2DInto, ifftShift2DInto, NORMALIZE_N, NORMALIZE_NONE, NORMALIZE_ROOT_N } from './fft2d.js';
import { binaryExponent } from '../math/binaryParts.js';

export { NORMALIZE_N, NORMALIZE_NONE, NORMALIZE_ROOT_N };

let cv = null;
let initPromise = null;
let workspaceSize = 0;
const workspace = new Map();
const matrices = new Map();
let matrixRows = 0, matrixCols = 0;

function disposeMatrices() {
  for (const mat of matrices.values()) mat.delete();
  matrices.clear();
  matrixRows = matrixCols = 0;
}

function getMatrix(slot, rows, cols) {
  if (matrixRows !== rows || matrixCols !== cols) {
    disposeMatrices();
    matrixRows = rows;
    matrixCols = cols;
  }
  let mat = matrices.get(slot);
  if (!mat) {
    mat = new cv.Mat(rows, cols, cv.CV_64FC2);
    matrices.set(slot, mat);
  }
  return mat;
}

// Only three internal slots: input A, input B, and extracted output. Calls are
// synchronous and copy results out before another evaluation can reuse them.
function getWorkspacePair(slot, size) {
  if (workspaceSize !== size) {
    workspace.clear();
    workspaceSize = size;
  }
  let pair = workspace.get(slot);
  if (!pair) {
    pair = { real: new Float64Array(size), imag: new Float64Array(size) };
    workspace.set(slot, pair);
  }
  return pair;
}

export function disposeOpenCVConvolutionWorkspace() {
  disposeMatrices();
  workspace.clear();
  workspaceSize = 0;
}

/**
 * Initialize OpenCV for convolution operations.
 * @returns {Promise<boolean>} Whether OpenCV is ready
 */
export function initConvolution2D() {
  if (cv && isOpenCVLoaded()) return Promise.resolve(true);

  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      cv = await getOpenCV();
      // Verify mulSpectrums is available
      if (typeof cv.mulSpectrums !== 'function') {
        console.error('convolution2d: cv.mulSpectrums not available - need custom OpenCV build');
        cv = null;
        return false;
      }
      return true;
    } catch (err) {
      console.error('convolution2d: failed to load OpenCV', err);
      cv = null;
      return false;
    }
  })().finally(() => { initPromise = null; });

  return initPromise;
}

/**
 * Check if convolution module is available.
 * @returns {boolean}
 */
export function isConvolution2DAvailable() {
  return cv !== null && isOpenCVLoaded() && typeof cv.mulSpectrums === 'function';
}

// Shift centered inputs before the DFT. Each operand has its own reusable
// matrix; autocorrelation can use the first operand's spectrum twice.
function transformInput(inputSlot, spectrumSlot, real, imag, rows, cols, centered) {
  const size = rows * cols;
  if (centered) {
    const shifted = getWorkspacePair(inputSlot, size);
    ifftShift2DInto(real, imag, rows, cols, shifted);
    real = shifted.real;
    imag = shifted.imag;
  }
  const input = getMatrix(inputSlot, rows, cols);
  const data = input.data64F;
  let peakR = 0, peakI = 0;
  for (let i = 0; i < size; i++) {
    data[i * 2] = real[i];
    data[i * 2 + 1] = imag[i];
    peakR = Math.max(peakR, Math.abs(real[i]));
    peakI = Math.max(peakI, Math.abs(imag[i]));
  }
  const spectrum = getMatrix(spectrumSlot, rows, cols);
  cv.dft(input, spectrum, cv.DFT_COMPLEX_OUTPUT);
  return { input, spectrum, weak: peakR >= peakI ? 1 : 0,
    high: Math.max(peakR, peakI), low: Math.min(peakR, peakI) };
}

function boostInput(operand, gain) {
  if (!operand.low) return;
  const data = operand.input.data64F;
  for (let i = operand.weak; i < data.length; i += 2) data[i] *= gain;
  cv.dft(operand.input, operand.spectrum, cv.DFT_COMPLEX_OUTPUT);
}

// Every term of one output channel contains exactly one weak factor.
// Give both weak input planes the same power-of-two gain, then divide
// just that output by it. The other output uses the original product.
// Reuse the input matrices so output arrays may alias either input.
function protectWeakProduct(a, b, evaluate, output, divisor, size) {
  if (!Number.isFinite(a.high) || !Number.isFinite(b.high)) return;
  const weak = a.weak === b.weak ? output.imag : output.real;
  if (!a.low && !b.low) {
    weak.fill(0, 0, size);
    return;
  }
  const room = field => field.low ? binaryExponent(field.high) - binaryExponent(field.low) : Infinity;
  const bits = Math.min(room(a), room(b));
  if (bits <= 12) return;
  const gain = 2 ** Math.min(1023, bits - 1);
  boostInput(a, gain);
  if (a !== b) boostInput(b, gain);
  const data = evaluate();
  const first = weak === output.real ? 0 : 1;
  for (let i = 0; i < size; i++) weak[i] = data[2 * i + first] / divisor / gain;
}

function evaluateProduct(kind, realA, imagA, realB, imagB, realOut, imagOut, rows, cols, options) {
  if (!cv) throw new Error('OpenCV not initialized. Call initConvolution2D() first.');
  const { zeroCentered = false, normalization = NORMALIZE_N } = options;
  const size = rows * cols;
  try {
    const a = transformInput('inputA', 'fftA', realA, imagA, rows, cols, zeroCentered);
    const self = kind === 'autocorrelation' || (kind === 'correlation' && realA === realB && imagA === imagB);
    const b = self ? a :
      transformInput('inputB', 'fftB', realB, imagB, rows, cols, zeroCentered);
    const product = getMatrix('product', rows, cols);
    const result = getMatrix('result', rows, cols);
    function evaluate() {
      cv.mulSpectrums(a.spectrum, b.spectrum, product, 0, kind !== 'convolution');
      cv.dft(product, result, cv.DFT_INVERSE | cv.DFT_COMPLEX_OUTPUT);
      return result.data64F;
    }

    // OpenCV returns the unscaled inverse. Normalize in double precision
    // before committing samples to the caller's output arrays.
    const divisor = normalization === NORMALIZE_NONE ? 1
      : normalization === NORMALIZE_ROOT_N ? Math.sqrt(size) : size;
    const output = zeroCentered ? getWorkspacePair('output', size) : { real: realOut, imag: imagOut };
    const data = evaluate();
    for (let i = 0; i < size; i++) {
      output.real[i] = data[i * 2] / divisor;
      output.imag[i] = data[i * 2 + 1] / divisor;
    }
    protectWeakProduct(a, b, evaluate, output, divisor, size);
    if (self && Number.isFinite(a.high)) {
      // R(-lag) = conj(R(lag)), so a lag equal to its own negative
      // has exactly zero imaginary component, even for a complex source.
      for (const y of rows % 2 ? [0] : [0, rows / 2]) {
        output.imag[y * cols] = 0;
        if (!(cols % 2)) output.imag[y * cols + cols / 2] = 0;
      }
    }
    if (zeroCentered) fftShift2DInto(output.real, output.imag, rows, cols, { real: realOut, imag: imagOut });
  } catch (error) {
    disposeOpenCVConvolutionWorkspace();
    throw error;
  }
}

/** Circular convolution of two row-major complex fields, written into caller-owned arrays. */
export function convolve2D(realA, imagA, realB, imagB, realOut, imagOut, rows, cols, options = {}) {
  evaluateProduct('convolution', realA, imagA, realB, imagB, realOut, imagOut, rows, cols, options);
}

/** Circular correlation conjugates the second field's spectrum. */
export function correlate2D(realA, imagA, realB, imagB, realOut, imagOut, rows, cols, options = {}) {
  evaluateProduct('correlation', realA, imagA, realB, imagB, realOut, imagOut, rows, cols, options);
}

/** Autocorrelation uses one forward DFT to form the power spectrum. */
export function autocorrelate2D(real, imag, realOut, imagOut, rows, cols, options = {}) {
  evaluateProduct('autocorrelation', real, imag, real, imag, realOut, imagOut, rows, cols, options);
}
