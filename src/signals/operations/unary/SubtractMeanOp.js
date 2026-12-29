/**
 * SubtractMeanOp - Subtract the mean from a signal
 *
 * Computes mean of real and imaginary parts independently,
 * then subtracts each from the corresponding part.
 * Result has zero mean (DC component removed).
 */

import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';
import { sampleMean, SampleSum } from '../../sampleStatistics.js';
import { subtractMeanEquation } from '../sampleReductionEquations.js';

// For clustered samples, subtract the DC offset before averaging. Same-sign
// values within a factor of two have exactly representable differences.
function centerChannel(values, output) {
  if (!values.length) return;
  const anchor = values[0];
  const magnitude = Math.abs(anchor);
  const minNormal = 2 ** -1022;
  const tiny = magnitude < minNormal;
  const lower = tiny ? -minNormal : Math.min(anchor / 2, anchor * 2);
  const upper = tiny ? minNormal : Math.max(anchor / 2, anchor * 2);
  // Scale small differences away from underflow before averaging, and large
  // differences away from overflow before accumulating their sum.
  const scale = magnitude < minNormal * 2 ** 53 ? minNormal : magnitude > Number.MAX_VALUE / values.length
    ? 2 ** 1023 : 1;
  // A narrower destination may round or overflow before centering. Round
  // only the final residual when writing into such a destination.
  const deltas = output instanceof Float64Array || Array.isArray(output)
    ? output : new Float64Array(values.length);
  const total = new SampleSum(values.length);
  for (let i = 0; i < values.length; i++) {
    const value = values[i];
    if (!(value >= lower && value <= upper && Number.isFinite(value))) {
      const mean = sampleMean(values);
      for (let j = 0; j < values.length; j++) output[j] = values[j] - mean;
      return;
    }
    const delta = (value - anchor) / scale;
    deltas[i] = delta;
    total.add(delta);
  }
  const offset = total.value();
  for (let i = 0; i < values.length; i++) output[i] = (deltas[i] - offset) * scale;
}

export class SubtractMeanOp extends UnaryOperation {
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

    centerChannel(real, output.real);
    centerChannel(imag, output.imag);

    copySampleGrid(input, output);
    output.isRealOnly = input.isRealOnly;
    output.isImagOnly = input.isImagOnly === true;
    output.name = `(${input.name || 'f'})−μ(${input.name || 'f'})`;
    return output;
  }

  getEquation(inputVar = 'f') {
    return subtractMeanEquation(inputVar);
  }

  static getMetadata() {
    return {
      id: 'subtractMean',
      name: 'Subtract Mean',
      symbol: 'f−μ',
      description: 'Subtract the mean value (remove DC component)',
      category: 'Arithmetic',
      docPath: '/operationdoc/subtractMean.md',
      mathDefinition: 'f - \\mu_f = f[x] - \\frac{1}{N}\\sum_{n=0}^{N-1} f[n]',
      parameters: [],
    };
  }
}
