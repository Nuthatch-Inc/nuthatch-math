/**
 * ReverseOp - Reverse a signal in time/space
 *
 * Output[n] = Input[-n] (with appropriate wrapping)
 * Reflects indices about the signal origin, with periodic wrapping.
 */

import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';
import { reverseEquation } from '../reorderingEquations.js';
import { indexOrigin1D } from '../../transformAxis.js';

export class ReverseOp extends UnaryOperation {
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
    const origin = indexOrigin1D(input);
    for (let n = 0; n < dimension; n++) {
      const reversedIndex = (2 * origin - n + dimension) % dimension;
      output.real[n] = real[reversedIndex];
      output.imag[n] = imag[reversedIndex];
    }

    const name = `rev(${input.name || 'f'})`;
    copySampleGrid(input, output);
    output.name = name;
    output.isRealOnly = input.isRealOnly;
    output.isImagOnly = input.isImagOnly === true;
    return output;
  }

  getEquation(inputVar = 'f') {
    return reverseEquation(inputVar);
  }

  static getMetadata() {
    return {
      id: 'reverse',
      name: 'Reverse',
      symbol: 'f(-t)',
      description: 'Time-reverse a signal: f(t) → f(-t)',
      category: 'Transform',
      docPath: '/operationdoc/reverse.md',
      mathDefinition: 'g[n] = f[-n]',
      parameters: [],
    };
  }
}
