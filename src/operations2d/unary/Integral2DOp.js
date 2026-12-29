import { validateCalculusParameters, calculusParameterError, integralLessonDefinition } from '../../signals/operations/calculusDefinition.js';
import { executeIntegralGPU } from '../util/gpuIntegral2D.js';

/**
 * Integral2DOp - 2D cumulative sum (summed area table)
 *
 * GPU parallel prefix scan; no CPU readback
 *
 * F(x,y) = Σ_{x'=0}^{x} Σ_{y'=0}^{y} f(x',y')
 *
 * Applied independently to real and imaginary parts.
 */

export class Integral2DOp {
  constructor(params = {}) {
    validateCalculusParameters('integral', params, 2);
    this.params = {
      normalize: params.normalize ?? false,
    };
  }

  execute(inputAcc, outputAcc, _suspend, _yAxis, _axes, dispatch) {
    return executeIntegralGPU(inputAcc, outputAcc, this.params.normalize, dispatch);
  }

  getParams() { return { ...this.params }; }

  setParams(params) {
    validateCalculusParameters('integral', params, 2);
    if (params.normalize !== undefined) this.params.normalize = params.normalize;
  }

  static getDomain() { return 'gpu'; }

  static getOutputIsRealOnly(input) {
    return input?.isRealOnly === true;
  }

  static getOutputIsImagOnly(input) {
    return input?.isImagOnly === true;
  }

  static getParameterError(params) { return calculusParameterError('integral', params, 2); }

  static getMetadata() {
    return {
      id: 'integral',
      name: 'Integral (SAT)',
      symbol: '∫f',
      description: '2D cumulative sum (summed area table)',
      category: 'Math',
      mathDefinition: integralLessonDefinition({}, 2),
      getMathDefinition: params => integralLessonDefinition(params, 2),
      parameters: [
        { name: 'normalize', displayName: 'Normalize', type: 'boolean', default: false, description: 'Divide by N (total pixel count)' },
      ],
    };
  }
}
