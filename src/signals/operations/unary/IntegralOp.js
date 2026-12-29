import { validateCalculusParameters, calculusParameterError, calculusEquation, integralLessonDefinition } from '../calculusDefinition.js';
/**
 * IntegralOp - Compute discrete integral using cumulative sum
 *
 * Running sum (cumulative integral):
 * F[n] = Σ(k=0 to n) f[k]
 */

import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

import { SampleSum } from '../../sampleStatistics.js';

// Raw and normalized integrals have the same running sum. Keep its low
// component until publication so a later cancellation can reveal it again.
function prefixSums(input, output, divisor) {
  const sum = new SampleSum(divisor);
  for (let i = 0; i < input.length; i++) {
    const value = input[i];
    if (value === 0) {
      output[i] = i ? output[i - 1] : 0;
      continue;
    }
    if (!Number.isFinite(value)) {
      // From the first nonfinite input onward IEEE addition determines the tail.
      let tail = value;
      output[i] = tail;
      for (let j = i + 1; j < input.length; j++) output[j] = tail += input[j];
      return;
    }
    sum.add(value);
    output[i] = sum.value();
  }
}

export class IntegralOp extends UnaryOperation {
  constructor(params = {}) {
    super();
    validateCalculusParameters('integral', params, 1);
    this.params = {
      normalize: params.normalize ?? false,
    };
  }

  execute(input) {
    const dimension = input.real.length;
    return this.executeInto(input, {
      real: new Float64Array(dimension),
      imag: new Float64Array(dimension),
    });
  }

  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    const real = input.real;
    const imag = input.imag;
    const dimension = real.length;

    const divisor = this.params.normalize ? dimension : 1;
    if (input.isImagOnly === true) output.real.fill(0);
    else prefixSums(real, output.real, divisor);
    if (input.isRealOnly === true) output.imag.fill(0);
    else prefixSums(imag, output.imag, divisor);

    const name = `∫(${input.name || 'f'})`;
    copySampleGrid(input, output);
    output.name = name;
    output.isRealOnly = input.isRealOnly;
    output.isImagOnly = input.isImagOnly === true;
    return output;
  }

  getEquation(inputVar = 'f') {
    return calculusEquation('integral', inputVar, this.params);
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    validateCalculusParameters('integral', params, 1);
    if (params.normalize !== undefined) this.params.normalize = params.normalize;
  }

  clone() {
    return new IntegralOp(this.getParams());
  }

  static getParameterError(params) { return calculusParameterError('integral', params, 1); }

  static getMetadata() {
    return {
      id: 'integral',
      name: 'Integral',
      symbol: '\\int f',
      description: 'Compute discrete integral as cumulative sum',
      category: 'Calculus',
      docPath: '/operationdoc/integral.md',
      mathDefinition: integralLessonDefinition(),
      getMathDefinition: integralLessonDefinition,
      parameters: [
        {
          name: 'normalize',
          displayName: 'Normalize',
          type: 'boolean',
          default: false,
          description: 'Divide result by signal length',
        },
      ],
    };
  }
}
