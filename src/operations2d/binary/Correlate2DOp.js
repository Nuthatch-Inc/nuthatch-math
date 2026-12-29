import { correlationEquation } from '../../signals/operations/correlationEquation.js';
import { correlationNormalizationParameter, validateCorrelationNormalization } from '../../signals/operations/correlationParameters.js';
/**
 * Correlate2DOp - 2D Cross-Correlation
 *
 * Uses FFT-based correlation: IFFT(FFT(A) · conj(FFT(B)))
 *
 * GPU FFT + conjugate spectrum multiply + GPU IFFT.
 *
 * Correlation measures similarity between two signals at different shifts.
 * The peak of the correlation indicates the shift at which the signals
 * are most similar.
 *
 * GPU data flow stays on the shared WebGL context. This operation intentionally
 * has no OpenCV/CPU fallback; if the GPU path cannot run, it fails fast.
 */

import { correlate2DGpu } from '../util/gpuFrequencyDomainConvolution2D.js';

function getMathDefinition({ normalize } = {}) {
  return correlationEquation('correlate', 'f', 'g', normalize);
}

export class Correlate2DOp {
  static getOutputIsRealOnly(inputA, inputB) {
    return (inputA?.isRealOnly === true && inputB?.isRealOnly === true)
      || (inputA?.isImagOnly === true && inputB?.isImagOnly === true);
  }

  static getOutputIsImagOnly(inputA, inputB) {
    return (inputA?.isRealOnly === true && inputB?.isImagOnly === true)
      || (inputA?.isImagOnly === true && inputB?.isRealOnly === true);
  }

  constructor(params = {}) {
    this.params = {
      normalize: validateCorrelationNormalization(params.normalize ?? 'reference-energy', 2),
    };
  }

  /**
   * Execute correlation operation
   * @param {WebGLSignalAccumulator} inputAccA - First input accumulator
   * @param {WebGLSignalAccumulator} inputAccB - Second input accumulator
   * @param {WebGLSignalAccumulator} outputAcc - Output accumulator to write to
   * @returns {boolean} True if successful
   */
  execute(inputAccA, inputAccB, outputAcc, yAxisMode) {
    return correlate2DGpu(inputAccA, inputAccB, outputAcc, {
      zeroCentered: outputAcc?.zeroCentered ?? true,
      yAxisMode,
      normalize: this.params.normalize,
    });
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    if (params.normalize !== undefined) this.params.normalize = validateCorrelationNormalization(params.normalize, 2);
  }

  static getDomain() {
    return 'gpu';
  }

  static getMetadata() {
    return {
      id: 'correlate',
      name: 'Correlation',
      symbol: '\\star',
      description: '2D cross-correlation using GPU FFT',
      category: 'Linear',
      docPath: '/operationdoc/correlation.md',
      mathDefinition: getMathDefinition(),
      getMathDefinition,
      getComplexNote({ normalize = 'reference-energy' } = {}) {
        if (normalize === 'output-standard') return 'N counts all pixels in the image.';
        if (normalize === 'reference-energy') return 'Scale the reference to unit energy before comparing the images.';
        if (normalize === 'output-coefficient') return 'Scale both images to unit energy without subtracting their means.';
        if (normalize === 'output-projection') return 'Divide by the reference energy to estimate its complex gain.';
      },
      parameters: [correlationNormalizationParameter(2)],
    };
  }
}
