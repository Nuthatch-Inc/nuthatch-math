import { correlationEquation } from '../../signals/operations/correlationEquation.js';
import { convolutionNormalizationParameter, validateConvolutionNormalization } from '../../signals/operations/correlationParameters.js';
/**
 * Convolve2DOp - 2D Convolution (GPU FFT)
 *
 * Uses FFT-based convolution: IFFT(FFT(A) · FFT(B))
 *
 * GPU data flow stays on the shared WebGL context. This operation intentionally
 * has no OpenCV/CPU fallback; if the GPU path cannot run, it fails fast.
 */

import { convolve2DGpu } from '../util/gpuFrequencyDomainConvolution2D.js';

function getMathDefinition({ normalize } = {}) {
  return correlationEquation('convolve', 'f', 'g', normalize);
}

export class Convolve2DOp {
  static getOutputIsRealOnly(inputA, inputB, params = {}) {
    if ((params.normalize ?? 'filter-standard') === 'filter-standard') {
      return (inputB?.isRealOnly === true || inputB?.isImagOnly === true) && inputA?.isRealOnly === true;
    }
    return (inputA?.isRealOnly === true && inputB?.isRealOnly === true)
      || (inputA?.isImagOnly === true && inputB?.isImagOnly === true);
  }

  static getOutputIsImagOnly(inputA, inputB, params = {}) {
    if ((params.normalize ?? 'filter-standard') === 'filter-standard') {
      return (inputB?.isRealOnly === true || inputB?.isImagOnly === true) && inputA?.isImagOnly === true;
    }
    return (inputA?.isRealOnly === true && inputB?.isImagOnly === true)
      || (inputA?.isImagOnly === true && inputB?.isRealOnly === true);
  }

  constructor(params = {}) {
    this.params = {
      normalize: validateConvolutionNormalization(params.normalize ?? 'filter-standard', 2), // 'none', 'output-standard', 'output-energy', 'filter-standard'
    };
  }

  /**
   * Execute convolution operation
   * @param {WebGLSignalAccumulator} inputAccA - First input accumulator
   * @param {WebGLSignalAccumulator} inputAccB - Second input accumulator (kernel/filter)
   * @param {WebGLSignalAccumulator} outputAcc - Output accumulator to write to
   * @returns {boolean} True if successful
   */
  execute(inputAccA, inputAccB, outputAcc, yAxisMode) {
    return convolve2DGpu(inputAccA, inputAccB, outputAcc, {
      zeroCentered: outputAcc?.zeroCentered ?? true,
      yAxisMode,
      normalize: this.params.normalize,
    });
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    if (params.normalize !== undefined) this.params.normalize = validateConvolutionNormalization(params.normalize, 2);
  }

  static getDomain() {
    return 'gpu';
  }

  static getMetadata() {
    return {
      id: 'convolve',
      name: 'Convolution',
      symbol: '*',
      description: '2D circular convolution using GPU FFT',
      category: 'Linear',
      docPath: '/operationdoc/convolution.md',
      mathDefinition: getMathDefinition(),
      getMathDefinition,
      getComplexNote({ normalize = 'filter-standard' } = {}) {
        if (normalize === 'output-standard' || normalize === 'output-energy') return 'N counts all pixels in the image.';
        if (normalize === 'filter-standard') return 'A filter with a nonzero sum preserves constant inputs.';
      },
      parameters: [convolutionNormalizationParameter(2)],
    };
  }
}
