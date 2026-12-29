import { checkOptions, requireChannel, requireBoolean, imaginaryChannel } from './validation.js';
import {
  createFourierKernel, NORMALIZE_ROOT_N, NORMALIZE_N, NORMALIZE_NONE,
} from './fourier.js';
import { computePupilResponses } from './transfer.js';
import { validateFFTLength } from './grid.js';
import { createLineTransform, computePointSpread } from './optics.js';
import { circularShiftPlane2D } from './circularShift2D.js';
import { originReadbackRow, screenRowToReadbackRow } from './signals/coordinateOrder2D.js';

const scales = new Map([['none', NORMALIZE_NONE], ['rootN', NORMALIZE_ROOT_N], ['N', NORMALIZE_N]]);
const fftKeys = ['real', 'imag', 'zeroCentered', 'inverse', 'normalization'];
const fftImageKeys = [...fftKeys, 'rows', 'cols', 'yAxisMode'];
const pupilKeys = ['real', 'imag', 'rows', 'cols', 'outputOrigin'];
const psfKeys = [...pupilKeys, 'normalize', 'includeStrehl'];

const scannedByKernel = { scanTyped: false };

// A result owns its arrays. Only the transform plans belong to the engine.
// Some exact transforms finish without invoking either backend.
export function createEngine(requested, wasm) {
  let calls = 0;
  let kernel = createFourierKernel({
    getWasm: () => wasm,
    onRadix2: () => { calls++; },
  });

  function begin() {
    if (!kernel) throw new Error('This math engine has been disposed.');
    calls = 0;
  }

  function backend() {
    return { requested, used: calls ? requested : 'formula', calls };
  }

  function computeFFT1D(options) {
    begin();
    checkOptions(options, fftKeys);
    const { real, imag, zeroCentered = false, inverse = false, normalization = 'rootN' } = options;
    requireBoolean('zeroCentered', zeroCentered);
    requireBoolean('inverse', inverse);
    if (!scales.has(normalization)) throw new RangeError('Choose none, N or rootN for normalization.');
    requireChannel('real', real, undefined, scannedByKernel);
    validateFFTLength(real.length);
    const result = kernel.computeFFT1D(real, imaginaryChannel(real, imag, scannedByKernel), zeroCentered, inverse,
      scales.get(normalization), undefined, undefined, { requireFiniteInput: true });
    if (!result) throw new RangeError('FFT samples must be finite numbers.');
    return { ...result, zeroCentered, inverse, normalization, inputHasImaginary: imag !== undefined, backend: backend() };
  }

  function makeTransform(rows, cols) {
    return createLineTransform(kernel.computeFFT1D, rows, cols);
  }

  /** Row-major complex DFT. Apply the scale on each axis while transforming
   * it so that the intermediate values have the same range as the 1D FFT. */
  function computeFFT2D(options) {
    begin();
    checkOptions(options, fftImageKeys);
    const { rows, cols, real, imag, zeroCentered = false, yAxisMode = 'image',
      inverse = false, normalization = 'rootN' } = options;
    requireBoolean('zeroCentered', zeroCentered);
    requireBoolean('inverse', inverse);
    if (!scales.has(normalization)) throw new RangeError('Choose none, N or rootN for normalization.');
    validateFFTLength(rows);
    validateFFTLength(cols);
    if (yAxisMode !== 'image' && yAxisMode !== 'math') throw new RangeError('Choose math or image for yAxisMode.');
    requireChannel('real', real, rows * cols);
    if (imag !== undefined) requireChannel('imag', imag, real.length);
    const x = zeroCentered ? Math.floor(cols / 2) : 0;
    const y = screenRowToReadbackRow(originReadbackRow(rows, zeroCentered, yAxisMode), rows);
    const copy = plane => x || y ? circularShiftPlane2D(plane, rows, cols, -x, -y) : Float64Array.from(plane);
    const restore = plane => x || y ? circularShiftPlane2D(plane, rows, cols, x, y) : plane;
    const re = copy(real);
    const im = imag === undefined ? new Float64Array(real.length) : copy(imag);
    const transform = createLineTransform(kernel.computeFFT1D, rows, cols, scales.get(normalization));
    transform(re, im, inverse);
    return { real: restore(re), imag: restore(im), rows, cols, zeroCentered, yAxisMode,
      inverse, normalization, inputHasImaginary: imag !== undefined, backend: backend() };
  }

  function readPupil(options, keys) {
    begin();
    checkOptions(options, keys);
    const { real, imag, rows, cols,
      outputOrigin = { x: Math.floor(cols / 2), y: Math.floor(rows / 2) } } = options;
    validateFFTLength(rows);
    validateFFTLength(cols);
    checkOptions(outputOrigin, ['x', 'y']);
    const { x, y } = outputOrigin;
    if (!Number.isInteger(x) || x < 0 || x >= cols || !Number.isInteger(y) || y < 0 || y >= rows) {
      throw new RangeError('outputOrigin must be a pixel inside the output image.');
    }
    requireChannel('real', real, rows * cols, scannedByKernel);
    const grid = { rows, cols, outputOrigin: { x, y }, inputHasImaginary: imag !== undefined };
    return { real, imag: imaginaryChannel(real, imag, scannedByKernel), grid };
  }

  function incoherentPSF(options) {
    const { real, imag, grid } = readPupil(options, psfKeys);
    const { normalize = true, includeStrehl = false } = options;
    requireBoolean('normalize', normalize);
    requireBoolean('includeStrehl', includeStrehl);
    const result = computePointSpread(makeTransform, real, imag, grid.rows, grid.cols,
      { outputOrigin: grid.outputOrigin, normalize, includeStrehl });
    return { ...result, ...grid, normalize, backend: backend() };
  }

  function pupilToPsfOtfMtf(options) {
    const { real, imag, grid } = readPupil(options, pupilKeys);
    const result = computePupilResponses(makeTransform, real, imag, grid.rows, grid.cols, grid.outputOrigin);
    return { ...result, ...grid, normalize: true, backend: backend() };
  }

  function dispose() {
    kernel?.clear();
    kernel = null;
    wasm?.freeAllConfigs();
    wasm = null;
  }

  return Object.freeze({ computeFFT1D, computeFFT2D, incoherentPSF, pupilToPsfOtfMtf, dispose });
}
