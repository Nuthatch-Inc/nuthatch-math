import { additionResidual, binary64Units, binaryParts } from '../../../math/binaryParts.js';
import { SampleSum } from '../../sampleStatistics.js';
import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';
import { quantizeEquation, quantizeMetadata, quantizeParameterError, quantizeParameters, quantizeValue, signedQuantizer } from '../quantizeDefinition.js';

// Start with a fresh residual for each channel and every execution.
function diffuseLine(values, result, step) {
  let i = 0;
  while (i < values.length && values[i] === 0) result[i++] = 0;
  if (i === values.length) return;
  let carry = new SampleSum();
  // Midpoints are odd multiples of half the step. Check whether the
  // product fits in 53 bits after removing the step's powers of two.
  const { coefficient, shift } = binaryParts(step);
  const factor = shift === -1074 ? Infinity : Number(coefficient);
  for (; i < values.length; i++) {
    const value = values[i];
    if (!Number.isFinite(value)) {
      result[i] = value;
      carry = new SampleSum();
      continue;
    }
    carry.add(value);
    const level = feedbackLevel(carry, step, factor);
    result[i] = level;
    if (Number.isFinite(level)) carry.add(-level);
    else carry = new SampleSum();
  }
}

function feedbackLevel(carry, step, factor) {
  const value = carry.value();
  const q = value / step;
  if (Number.isFinite(value)) {
    if (Math.abs(q) >= 2 ** 53) return value;
    const code = Math.round(q) + 0;
    if (Math.abs(q) >= 2 ** 52 || .5 - Math.abs(q - code) > Number.EPSILON * Math.abs(q)) return step * code;
    // At an exactly representable midpoint only the sign of the lost
    // part matters. A true tie rounds up, including at −½.
    if (q - code === -.5 && Math.abs(q) * factor < 2 ** 52 && !carry.expanded) {
      const low = additionResidual(carry.sum, carry.correction, value);
      return step * (low < 0 ? code - 1 : code);
    }
  }
  // Resolve an ambiguous quotient or an overflowing sum before rounding.
  // Integer division truncates, so negative numerators need floor division.
  const grid = binary64Units(step);
  const n = 2n * carry.exactUnits() + grid, d = 2n * grid;
  return step * Number(n < 0n ? (n - d + 1n) / d : n / d);
}

function signedLevel(value, word, mode) {
  if (!Number.isFinite(value)) return value;
  const level = quantizeValue(value, word.stepSize, mode);
  if (word.overflow === 'saturate') return Math.max(-1, Math.min(word.max, level)) + 0;
  // Reduce the rounded level before shifting into the signed interval.
  // Adding one before reduction can erase the low bit of a large integer.
  const r = level % 2;
  return r >= 1 ? r - 2 : r < -1 ? r + 2 : r + 0;
}

export class QuantizeOp extends UnaryOperation {
  constructor(params) { super(quantizeParameters(params)); }
  setParams(params) { this.params = quantizeParameters({ ...this.params, ...params }); }
  static getParameterError(params) { return quantizeParameterError(params); }
  static getMetadata() { return quantizeMetadata; }
  getParameterMetadata() { return quantizeMetadata.parameters; }
  getEquation(input = 'f') { return quantizeEquation(input, this.params); }

  execute(input) {
    return this.executeInto(input, {
      real: new Float64Array(input.real.length), imag: new Float64Array(input.real.length),
    });
  }

  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    const { stepSize, mode } = this.params;
    const word = signedQuantizer(this.params);
    if (word) {
      for (let i = 0; i < input.real.length; i++) {
        output.real[i] = signedLevel(input.real[i], word, mode);
        output.imag[i] = signedLevel(input.imag[i], word, mode);
      }
    } else if (mode === 'diffuse') {
      diffuseLine(input.real, output.real, stepSize);
      diffuseLine(input.imag, output.imag, stepSize);
    } else {
      for (let i = 0; i < input.real.length; i++) {
        output.real[i] = quantizeValue(input.real[i], stepSize, mode);
        output.imag[i] = quantizeValue(input.imag[i], stepSize, mode);
      }
    }
    copySampleGrid(input, output);
    output.isRealOnly = input.isRealOnly === true;
    output.isImagOnly = input.isImagOnly === true;
    output.name = quantizeEquation(input.name || 'f', this.params, false);
    return output;
  }
}
