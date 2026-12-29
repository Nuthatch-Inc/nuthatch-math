import { complexExponentialInto } from '../../complexExponential.js';
/**
 * ExpOp - Compute the complex exponential of a signal
 *
 * For complex z = a + bi:
 * exp(z) = e^a · (cos(b) + i·sin(b))
 */

import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';
import { exponentialDefinition } from '../commonScalarDefinition.js';

export class ExpOp extends UnaryOperation {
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


    complexExponentialInto(real, imag, output.real, output.imag);

    const name = `exp(${input.name || 'f'})`;
    copySampleGrid(input, output);
    output.name = name;
    output.isRealOnly = input.isRealOnly;
    output.isImagOnly = false;
    return output;
  }

  getEquation(inputVar = 'f') {
    return `e^{${inputVar}}`;
  }

  static getMetadata() {
    return {
      id: 'exp',
      name: 'Exponential',
      symbol: 'e^f',
      description: 'Compute the complex exponential of a signal',
      category: 'Math',
      docPath: '/operationdoc/exp.md',
      ...exponentialDefinition,
      parameters: [],
    };
  }
}
