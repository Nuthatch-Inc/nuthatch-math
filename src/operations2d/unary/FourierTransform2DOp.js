import { waitForOpenCV } from '../pendingOpenCV.js';
import { validateTransformNormalization } from '../../signals/operations/transformNormalization.js';
import { fft2D, ifft2D, initOpenCVFFT, isOpenCVFFTAvailable,
  NORMALIZE_N, NORMALIZE_NONE, NORMALIZE_ROOT_N } from '../../opencv/fft2d.js';
import { getGpuFFTNormalizationScale, gpuFFT2D, isGpuFFTSupported } from '../../fft/gpu-fft2d.js';
import { fftOutputOrigin2D } from '../../signals/coordinateOrder2D.js';
import { GPU_TIMING, OP2D_FFT_PERF_DEBUG } from '../../debug.js';
import { readFftInputCornerOrder, writeFftOutputCornerOrder } from '../util/FftFramebufferBoundary2D.js';
import { reduceChannelRangesGpu } from '../util/gpuScalarReduction2D.js';
import { OperationInputError } from '../OperationInputError.js';

const normalizationModes = { none: NORMALIZE_NONE, n: NORMALIZE_N, 'root-n': NORMALIZE_ROOT_N };
const profile = GPU_TIMING || OP2D_FFT_PERF_DEBUG;

function rejectInput(inverse) {
  const name = inverse ? 'inverse FFT' : 'FFT';
  const error = new OperationInputError(`The ${name} input contains an infinite or undefined value. In Edit, check the signal or operation that supplies this input.`);
  error.fftTopic = inverse ? 'ifft' : 'fft';
  throw error;
}

// Keep GPU timers outside the normal execution path. End and delete any owned
// query even when shader execution throws. Never end a caller's active query.
function profileGpuTransform(gl, description, run) {
  let ext, query, started = false;
  if (GPU_TIMING) {
    try {
      gl.finish();
      ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
      if (ext && !gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) {
        query = gl.createQuery();
        if (query) {
          gl.beginQuery(ext.TIME_ELAPSED_EXT, query);
          started = true;
        }
      }
    } catch {
      // Timing availability does not determine whether the transform can run.
    }
  }
  const start = performance.now();
  try {
    return run();
  } finally {
    const submitted = performance.now();
    let gpuMs = null;
    try {
      if (started) gl.endQuery(ext.TIME_ELAPSED_EXT);
      if (GPU_TIMING) gl.finish();
      if (started && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE) && !gl.getParameter(ext.GPU_DISJOINT_EXT)) {
        gpuMs = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
      }
    } catch {
      // Keep the submission/wall measurements if the timer is unavailable.
    } finally {
      if (query) gl.deleteQuery(query);
    }
    console.log(`[FFT2D Perf] ${description} path=gpu submit=${(submitted - start).toFixed(2)}ms ` +
      `wall=${(performance.now() - start).toFixed(2)}ms gpu=${gpuMs?.toFixed(2) ?? 'n/a'}ms`);
  }
}

export class FourierTransform2DOp {
  constructor(params, inverse) {
    this.inverse = inverse;
    this.params = { normalize: validateTransformNormalization(params.normalize ?? 'root-n', 2) };
  }

  getParams() { return { ...this.params }; }

  setParams(params) {
    if (params.normalize !== undefined) this.params.normalize = validateTransformNormalization(params.normalize, 2);
  }

  static getDomain() { return 'either'; }
  static getOutputIsRealOnly() { return false; }

  // The operation and segment entry points use the same transform and scaling.
  // Their callers own the row order and the lifetime of their output arrays.
  _transform(real, imag, outReal, outImag, rows, cols, origin) {
    // These are already the OpenCV input arrays. The FFT mixes every
    // sample into every bin, even when some output components look finite.
    for (let i = 0; i < rows * cols; i++) {
      if (!Number.isFinite(real[i]) || !Number.isFinite(imag[i])) rejectInput(this.inverse);
    }
    const transform = this.inverse ? ifft2D : fft2D;
    try {
      transform(real, imag, outReal, outImag, rows, cols, {
        zeroCentered: !!(origin?.x || origin?.y),
        origin,
        normalization: normalizationModes[this.params.normalize],
      });
      return true;
    } catch (error) {
      console.error(`${this.inverse ? 'IFFT2DOp' : 'FFT2DOp'}: OpenCV transform failed:`, error);
      return false;
    }
  }

  execute(inputAcc, outputAcc, suspendForOpenCV, yAxisMode = 'math', _axes, dispatch) {
    if (!inputAcc || !outputAcc) {
      console.error(`${this.inverse ? 'IFFT2DOp' : 'FFT2DOp'}: missing accumulator arguments`);
      return false;
    }
    outputAcc._op2dRangeScale = undefined;
    outputAcc._op2dRangeScaleSource = undefined;
    if (!inputAcc.gl || !outputAcc.gl || inputAcc.contextLost || outputAcc.contextLost) return false;

    const cols = outputAcc.dimX || outputAcc.width, rows = outputAcc.dimY || outputAcc.height;
    const normalize = this.params.normalize, id = this.inverse ? 'ifft' : 'fft';
    const scale = getGpuFFTNormalizationScale(cols, rows, normalize);
    if (inputAcc.gl === outputAcc.gl && isGpuFFTSupported(cols, rows)) {
      // Check the staged image before the FFT reuses it as scratch. In a
      // live calculation the preceding arrays can belong to an older frame.
      if (!dispatch?.fftInputVerified) {
        const range = reduceChannelRangesGpu(inputAcc);
        if (!range) throw new Error('The FFT input could not be checked.');
        if (!Number.isFinite(range.real.min) || !Number.isFinite(range.imag.min)) rejectInput(this.inverse);
      }
      // gpuFFT2D consumes the staged input as ping-pong scratch and versions
      // both accumulators. The executor observes that version before reuse.
      const origin = fftOutputOrigin2D(cols, rows, outputAcc.zeroCentered ?? true, yAxisMode);
      const options = { origin, normalize, inverse: this.inverse };
      const success = profile
        ? profileGpuTransform(outputAcc.gl, `op=${id} normalize=${normalize} scale=${scale} dims=${cols}x${rows}`, () => gpuFFT2D(inputAcc, outputAcc, cols, rows, options))
        : gpuFFT2D(inputAcc, outputAcc, cols, rows, options);
      if (success) {
        outputAcc._op2dRangeScale = scale;
        outputAcc._op2dRangeScaleSource = `${id}:${normalize}`;
        return true;
      }
    }

    if (profile) console.warn(`[FFT2D Perf] op=${id} GPU unavailable or failed, trying OpenCV for ${cols}x${rows}`);

    // DANGEROUS ALTERNATIVE CODEPATH: OpenCV covers non-radix-two shapes
    // and incompatible GPU contexts. Keep the independently checked boundary
    // until the native GPU supports those layouts.
    if (!isOpenCVFFTAvailable()) {
      return waitForOpenCV(initOpenCVFFT(), suspendForOpenCV);
    }
    const start = profile ? performance.now() : 0;
    const workspace = readFftInputCornerOrder(inputAcc, yAxisMode);
    if (!workspace) return false;
    const { real, imag } = workspace;
    const { real: outReal, imag: outImag } = workspace.output;
    const computeStart = profile ? performance.now() : 0;
    if (!this._transform(real, imag, outReal, outImag, rows, cols)) return false;
    const writeStart = profile ? performance.now() : 0;
    writeFftOutputCornerOrder(outputAcc, outReal, outImag, yAxisMode);
    outputAcc._op2dSliceCoordinateMode = 'display';
    outputAcc._op2dRangeScale = scale;
    outputAcc._op2dRangeScaleSource = `${id}:opencv:${normalize}`;
    if (profile) {
      if (GPU_TIMING) {
        try { outputAcc.gl.finish(); } catch { /* Keep submission timing if the context is lost. */ }
      }
      const done = performance.now();
      console.warn(`[FFT2D Perf] op=${id} path=opencv normalize=${normalize} scale=${scale} dims=${cols}x${rows} ` +
        `readback=${(computeStart - start).toFixed(2)}ms compute=${(writeStart - computeStart).toFixed(2)}ms ` +
        `write=${(done - writeStart).toFixed(2)}ms total=${(done - start).toFixed(2)}ms`);
    }
    return true;
  }

  // OpenCV segments pass framebuffer-ordered samples and retain this result
  // after the next operation, so each result needs independently owned channels.
  executeOpenCV(realIn, imagIn, rows, cols, { zeroCentered = true, yAxisMode = 'math' } = {}) {
    if (!isOpenCVFFTAvailable()) return null;
    const real = new Float64Array(rows * cols), imag = new Float64Array(rows * cols);
    const origin = fftOutputOrigin2D(cols, rows, zeroCentered, yAxisMode);
    return this._transform(realIn, imagIn, real, imag, rows, cols, origin) ? { real, imag } : null;
  }
}
