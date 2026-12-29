import { correlationEquation } from '../../signals/operations/correlationEquation.js';
import { waitForOpenCV } from '../pendingOpenCV.js';
import { readFftInputCornerOrder, writeFftOutputCornerOrder } from '../util/FftFramebufferBoundary2D.js';

/** Circular autocorrelation on GPU; existing OpenCV path handles unsupported FFT sizes. */
import { normalizeCorrelationInput, validateAutoCorrelationNormalization } from '../../signals/operations/normalizeCorrelationInput.js';

import {
  initConvolution2D,
  isConvolution2DAvailable,
  autocorrelate2D,
  NORMALIZE_N
} from '../../opencv/convolution2d.js';
import { autocorrelate2DGpu, writeNormalizedAutocorrelation2D } from '../util/gpuFrequencyDomainTransforms2D.js';
import { OP2D_REDUCTION_PERF_DEBUG } from '../../debug.js';
import { isGpuFFTSupported } from '../../fft/gpu-fft2d.js';
import {
  scaleAccumulatorInPlaceGpu,
} from '../util/gpuScalarReduction2D.js';

function getMathDefinition({ normalize } = {}) {
  if (normalize === 'none') {
    return 'R_{ff}(\\tau_x, \\tau_y) = \\sum_{x,y} f(x,y) \\cdot f^*(x-\\tau_x, y-\\tau_y)';
  }
  return correlationEquation('autocorrelate', 'f', 'f', normalize);
}

export class Autocorrelate2DOp {
  static getOutputIsRealOnly(input) {
    return input?.isRealOnly === true || input?.isImagOnly === true;
  }

  constructor(params = {}) {
    this.params = {
      normalize: validateAutoCorrelationNormalization(params.normalize ?? 'coefficient'), // 'none', 'biased', 'coefficient'
    };
  }

  /**
   * Execute autocorrelation operation
   * @param {WebGLSignalAccumulator} inputAcc - Input accumulator with data
   * @param {WebGLSignalAccumulator} outputAcc - Output accumulator to write to
   * @returns {boolean} True if successful
   */
  execute(inputAcc, outputAcc, suspendForOpenCV, yAxisMode = 'math') {
    if (!inputAcc || !outputAcc) {
      console.error('Autocorrelate2DOp: missing accumulator arguments');
      return false;
    }

    validateAutoCorrelationNormalization(this.params.normalize);
    const dimX = outputAcc.dimX || outputAcc.width;
    const dimY = outputAcc.dimY || outputAcc.height;
    const zeroCentered = outputAcc.zeroCentered ?? true;

    // ── GPU fast path ──
    if (isGpuFFTSupported(dimX, dimY) &&
        inputAcc.gl && inputAcc.gl === outputAcc.gl &&
        !inputAcc.contextLost && !outputAcc.contextLost) {
      const gpuOk = autocorrelate2DGpu(inputAcc, outputAcc, {
        zeroCentered, yAxisMode, ifftNormalize: 'n', normalizeInput: this.params.normalize === 'coefficient',
      });
      if (gpuOk) {
        let outputRangeScale = 1;
        // Coefficient mode normalizes input before FFT to avoid energy overflow.
        if (this.params.normalize === 'biased') {
          outputRangeScale = 1 / (dimX * dimY);
          const t0 = OP2D_REDUCTION_PERF_DEBUG ? performance.now() : 0;
          const scaled = scaleAccumulatorInPlaceGpu(outputAcc, outputRangeScale);
          if (OP2D_REDUCTION_PERF_DEBUG) {
            console.log(
              `[Reduction2D Perf] op=autocorrelate path=gpuScale normalize=biased ` +
              `ms=${(performance.now() - t0).toFixed(2)}`
            );
          }
          if (!scaled) return false;
        }
        outputAcc._op2dRangeScale = outputRangeScale;
        outputAcc._op2dRangeScaleSource = `autocorrelate:${this.params.normalize}`;
        return true;
      }
    }

    // DANGEROUS ALTERNATIVE CODEPATH: existing OpenCV support for non-power-of-two
    // FFT sizes. Remove when the GPU FFT supports these dimensions.
    if (!isConvolution2DAvailable()) {
      return waitForOpenCV(initConvolution2D(), suspendForOpenCV);
    }

    // Read input data from accumulator
    const data = readFftInputCornerOrder(inputAcc, yAxisMode);

    if (!data) {
      console.error('Autocorrelate2DOp: failed to read input data');
      return false;
    }

    if (this.params.normalize === 'coefficient') {
      normalizeCorrelationInput(data.real, data.imag, data.real, data.imag, 'energy');
    }

    // Prepare output buffers
    const { real: realOut, imag: imagOut } = data.output;

    // Inverse-FFT 1/N produces the raw correlation sum. Statistical
    // normalization is separate: biased divides that sum by N once more.

    // Execute autocorrelation
    try {
      autocorrelate2D(
        data.real, data.imag,
        realOut, imagOut,
        dimY, dimX, // rows, cols
        { zeroCentered: false, normalization: NORMALIZE_N }
      );
    } catch (err) {
      console.error('Autocorrelate2DOp: autocorrelation failed:', err);
      return false;
    }

    // Write result to output accumulator
    if (this.params.normalize === 'coefficient') {
      return writeNormalizedAutocorrelation2D(inputAcc, outputAcc, realOut, imagOut, yAxisMode);
    }
    writeFftOutputCornerOrder(outputAcc, realOut, imagOut, yAxisMode);
    if (this.params.normalize === 'biased') {
      return scaleAccumulatorInPlaceGpu(outputAcc, 1 / (dimX * dimY));
    }

    return true;
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    if (params.normalize !== undefined) this.params.normalize = validateAutoCorrelationNormalization(params.normalize);
  }

  static getOutputRange(inputRange, params = {}) {
    if (params.normalize === 'coefficient') {
      return {
        minVal: -1,
        maxVal: 1,
        isRealOnly: inputRange?.isRealOnly !== false,
      };
    }
    return null;
  }

  static getDomain() {
    return 'either';
  }

  static getMetadata() {
    return {
      id: 'autocorrelate',
      name: 'Autocorrelation',
      symbol: 'R_{ff}',
      description: '2D circular autocorrelation: R_ff = IFFT(|FFT(f)|²)',
      category: 'Statistical',
      mathDefinition: getMathDefinition(),
      getMathDefinition,
      getComplexNote({ normalize = 'coefficient' } = {}) {
        if (normalize === 'biased') return 'N counts all pixels in the image.';
        return normalize === 'none'
          ? 'The value at zero lag equals the image energy.'
          : 'At zero lag a nonzero image gives 1. A zero image stays zero.';
      },
      parameters: [
        {
          name: 'normalize',
          displayName: 'Normalization',
          type: 'select',
          options: [
            { value: 'none', label: 'None (raw output)' },
            { value: 'biased', label: 'Average (÷N)' },
            { value: 'coefficient', label: 'Coefficient (peak = 1)' },
          ],
          default: 'coefficient',
          description: 'Output scaling',
        },
      ],
    };
  }
}
