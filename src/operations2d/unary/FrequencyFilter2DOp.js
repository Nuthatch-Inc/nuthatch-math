import { waitForOpenCV } from '../pendingOpenCV.js';
import { filterParameters, filterParameterError } from '../../signals/operations/filterParameters.js';
import { FILTER_OPERATION_DEFINITION } from '../../signals/operations/filterEquations.js';
/**
 * Frequency-domain filters for 2D signals: Lowpass, Highpass, Bandpass
 *
 * GPU FFT → circular mask → inverse FFT, with existing OpenCV dimension fallback.
 * Uses radial distance from DC for circularly symmetric frequency response.
 * Reuses filterShapes.js transfer functions from 1D operations.
 */

import {
  initOpenCVFFT,
  isOpenCVFFTAvailable,
  fft2D,
  ifftMaskedReal2D,
  NORMALIZE_ROOT_N,
} from '../../opencv/fft2d.js';
import {
  createFilterResponse,
  FILTER_SHAPES,
  SHAPE_PARAM_METADATA,
  ROLLOFF_PARAM_METADATA,
  ORDER_PARAM_METADATA,
} from '../../signals/operations/filterShapes.js';
import { frequencyFilter2DGpu } from '../util/gpuFrequencyDomainTransforms2D.js';
import { filterSourceKey, sameFilterSource, getFrequencyFilterWorkspace, getFrequencyFilterMask, secondFilterSpectrum } from '../util/FrequencyFilterWorkspace.js';
import { isGpuFFTSupported } from '../../fft/gpu-fft2d.js';
import { readComplexInput } from '../../gpuRuntime/readSignalRegion.js';
import { writeFftOutputGpuOrder } from '../util/FftFramebufferBoundary2D.js';


function shapeControls() {
  return [
    { ...SHAPE_PARAM_METADATA, displayName: 'Shape',
      options: SHAPE_PARAM_METADATA.options.map(value => ({ value, label: value })) },
    { ...ROLLOFF_PARAM_METADATA, displayName: 'Rolloff' },
    { ...ORDER_PARAM_METADATA, displayName: 'Order' },
  ];
}

// Radial gain depends only on u² + v² in bin units, even on a
// rectangular grid. Within the common square, (v,u) is already
// available in an earlier row. Beyond it, compute the full row.
function fillQuadrant(mask, stride, width, height, computeH) {
  for (let v = 0; v < height; v++) {
    const row = v * stride;
    const copied = v < width ? v : 0;
    for (let u = 0; u < copied; u++) mask[row + u] = mask[u * stride + v];
    for (let u = copied; u < width; u++) mask[row + u] = computeH(Math.sqrt(u*u + v*v));
  }
}

// OpenCV consumes the full Float64 mask. Mirror the quadrant across both
// axes, keeping the DC and Nyquist edges in place on odd and even grids.
function fillFilterMask(mask, width, height, computeH) {
  const cols = (width >> 1) + 1, rows = (height >> 1) + 1;
  fillQuadrant(mask, width, cols, rows, computeH);
  for (let v = 0; v < rows; v++) {
    const row = v * width;
    for (let u = cols; u < width; u++) mask[row + u] = mask[row + width - u];
    if (v && 2*v < height) mask.copyWithin((height - v) * width, row, row + width);
  }
}

// A rectangular response admits a single interval of integer squared
// distances. Search the canonical gain rather than squaring a rounded
// cutoff. This keeps the exact edge at e.g. sqrt(13)/width and preserves
// the strict lower edge of Highpass and inclusive edges of Bandpass.
function rectangularPassband(kind, params, dimX, dimY, computeH) {
  const end = (dimX >> 1) ** 2 + (dimY >> 1) ** 2 + 1;
  const firstWithGain = (gainAt, gain) => {
    let lo = 0, hi = end;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (gainAt(Math.sqrt(mid)) === gain) hi = mid;
      else lo = mid + 1;
    }
    return lo;
  };
  if (kind === 'lowpass') return { start: 0, end: firstWithGain(computeH, 0) };
  if (kind === 'highpass') return { start: firstWithGain(computeH, 1), end };

  // Search each edge separately so a narrow band can be empty.
  const lower = createFilterResponse(kind, { ...params, highCutoff: Math.sqrt(end) / dimX }, dimX);
  const upper = createFilterResponse(kind, { ...params, lowCutoff: 0 }, dimX);
  return { start: firstWithGain(lower, 1), end: firstWithGain(upper, 0) };
}

function gpuMask(gl, kind, params, dimX, dimY, computeH) {
  if (params.shape === FILTER_SHAPES.RECTANGULAR) {
    return rectangularPassband(kind, params, dimX, dimY, computeH);
  }

  // Store only nonnegative bin distances. Include the origin and each
  // Nyquist edge. The shader mirrors the lookup in unshifted FFT order.
  const width = (dimX >> 1) + 1;
  const height = (dimY >> 1) + 1;
  // The input image can change without changing the frequency response.
  // Key the single upload slot by the full validated settings and grid.
  const contentKey = JSON.stringify([kind, dimX, dimY, params]);
  const data = () => {
    const gains = getFrequencyFilterMask(gl, width * height);
    fillQuadrant(gains, width, width, height, computeH);
    return gains;
  };
  return { data, width, height, contentKey };
}

function applyFilter(kind, params, inputAcc, outputAcc, suspendForOpenCV) {
  const dimX = outputAcc?.dimX || outputAcc?.width || 0;
  const dimY = outputAcc?.dimY || outputAcc?.height || 0;
  const computeH = createFilterResponse(kind, params, dimX);
  const gl = inputAcc?.gl;
  if (gl && gl === outputAcc?.gl && !inputAcc.contextLost && !outputAcc.contextLost &&
      isGpuFFTSupported(dimX, dimY)) {
    const mask = gpuMask(gl, kind, params, dimX, dimY, computeH);
    if (frequencyFilter2DGpu(inputAcc, outputAcc, mask)) return true;
  }
  return executeFilter(inputAcc, outputAcc, computeH, suspendForOpenCV);
}

/**
 * DANGEROUS ALTERNATIVE CODEPATH: existing OpenCV WASM FFT for dimensions
 * unsupported by the GPU FFT. Remove when GPU FFT supports those dimensions.
 */
function executeFilter(inputAcc, outputAcc, computeH, suspendForOpenCV) {
  if (!isOpenCVFFTAvailable()) {
    return waitForOpenCV(initOpenCVFFT(), suspendForOpenCV);
  }
  if (!inputAcc?.gl || !outputAcc) return false;
  const dimX = outputAcc.dimX || outputAcc.width;
  const dimY = outputAcc.dimY || outputAcc.height;
  const work = getFrequencyFilterWorkspace(inputAcc.gl, dimX * dimY);
  const { real, imag, fftReal, fftImag, mask } = work;
  const hasReal = inputAcc.isImagOnly !== true;
  const hasImag = inputAcc.isRealOnly !== true;
  const both = hasReal && hasImag;
  const key = filterSourceKey(inputAcc);
  const second = secondFilterSpectrum(work, both && key);
  // Oversized complex fields share one pair of FFT arrays in sequence.
  const source = both && !second ? null : key;
  const reuse = sameFilterSource(work.source, source);
  work.source = null;
  if (!reuse && !readComplexInput(inputAcc, work)) return false;
  fillFilterMask(mask, dimX, dimY, computeH);

  // Apply the even mask to each real field separately, so roundoff in a
  // strong channel cannot overwhelm its weak neighbor. OpenCV reads each
  // input completely before writing its output, including the zero plane.
  const filter = (samples, re, im) => {
    if (!reuse) fft2D(samples, im.fill(0), re, im, dimY, dimX, { normalization: NORMALIZE_ROOT_N });
    ifftMaskedReal2D(re, im, mask, samples, dimY, dimX);
  };
  try {
    if (hasReal) filter(real, fftReal, fftImag);
    if (hasImag) filter(imag, second?.real ?? fftReal, second?.imag ?? fftImag);
    writeFftOutputGpuOrder(outputAcc, hasReal ? real : null, hasImag ? imag : null);
    work.source = source;
  } catch (err) {
    console.error('Filter2DOp: FFT failed:', err);
    return false;
  }
  return true;
}

// ---------- Lowpass ----------

export class Lowpass2DOp {
  static getOutputIsImagOnly(input) {
    return input?.isImagOnly === true;
  }

  static getOutputIsRealOnly(input) {
    return input?.isRealOnly === true;
  }

  constructor(params = {}) {
    this.params = filterParameters('lowpass', params);
  }

  execute(inputAcc, outputAcc, suspendForOpenCV) {
    return applyFilter('lowpass', this.params, inputAcc, outputAcc, suspendForOpenCV);
  }

  getParams() { return { ...this.params }; }

  setParams(params) {
    this.params = filterParameters('lowpass', params, this.params);
  }

  static getParameterError(params) { return filterParameterError('lowpass', params); }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'lowpass',
      name: 'Lowpass Filter',
      symbol: 'LP(f)',
      description: 'Circular lowpass filter in frequency domain',
      category: 'Filters',
      mathDefinition: FILTER_OPERATION_DEFINITION,
      parameters: [
        { name: 'cutoff', displayName: 'Cutoff', type: 'number', default: 0.25, min: 0, max: 0.5, step: 0.01, description: 'Radial cutoff in bins divided by image width (0.5 = horizontal Nyquist)' },
        ...shapeControls(),
      ],
    };
  }
}

// ---------- Highpass ----------

export class Highpass2DOp {
  static getOutputIsImagOnly(input) {
    return input?.isImagOnly === true;
  }

  static getOutputIsRealOnly(input) {
    return input?.isRealOnly === true;
  }

  constructor(params = {}) {
    this.params = filterParameters('highpass', params);
  }

  execute(inputAcc, outputAcc, suspendForOpenCV) {
    return applyFilter('highpass', this.params, inputAcc, outputAcc, suspendForOpenCV);
  }

  getParams() { return { ...this.params }; }

  setParams(params) {
    this.params = filterParameters('highpass', params, this.params);
  }

  static getParameterError(params) { return filterParameterError('highpass', params); }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'highpass',
      name: 'Highpass Filter',
      symbol: 'HP(f)',
      description: 'Circular highpass filter in frequency domain',
      category: 'Filters',
      mathDefinition: FILTER_OPERATION_DEFINITION,
      parameters: [
        { name: 'cutoff', displayName: 'Cutoff', type: 'number', default: 0.25, min: 0, max: 0.5, step: 0.01, description: 'Radial cutoff in bins divided by image width (0.5 = horizontal Nyquist)' },
        ...shapeControls(),
      ],
    };
  }
}

// ---------- Bandpass ----------

export class Bandpass2DOp {
  static getOutputIsImagOnly(input) {
    return input?.isImagOnly === true;
  }

  static getOutputIsRealOnly(input) {
    return input?.isRealOnly === true;
  }

  constructor(params = {}) {
    this.params = filterParameters('bandpass', params);
  }

  execute(inputAcc, outputAcc, suspendForOpenCV) {
    return applyFilter('bandpass', this.params, inputAcc, outputAcc, suspendForOpenCV);
  }

  getParams() { return { ...this.params }; }

  setParams(params) {
    this.params = filterParameters('bandpass', params, this.params);
  }

  static getParameterError(params) { return filterParameterError('bandpass', params); }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'bandpass',
      name: 'Bandpass Filter',
      symbol: 'BP(f)',
      description: 'Circular bandpass filter in frequency domain',
      category: 'Filters',
      mathDefinition: FILTER_OPERATION_DEFINITION,
      parameters: [
        { name: 'lowCutoff', maxParameter: 'highCutoff', displayName: 'Low Cutoff', type: 'number', default: 0.1, min: 0, max: 0.5, step: 0.01, description: 'Lower radial cutoff in bins divided by image width' },
        { name: 'highCutoff', minParameter: 'lowCutoff', displayName: 'High Cutoff', type: 'number', default: 0.4, min: 0, max: 0.5, step: 0.01, description: 'Upper radial cutoff in bins divided by image width' },
        ...shapeControls(),
      ],
    };
  }
}
