/**
 * SquareRootOp - Compute square root of a complex signal
 *
 * Uses the shared stable principal square root (nonnegative real component).
 * On the negative real axis, selects the positive imaginary root, including
 * an input imaginary component of signed zero.
 */

import { squareRootDefinition } from '../commonScalarDefinition.js';
import { principalSquareRootInto } from '../../complexSquareRoot.js';
import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

export class SquareRootOp extends UnaryOperation {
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

    principalSquareRootInto(real, imag, output.real, output.imag);

    const name = `√(${input.name || 'f'})`;
    copySampleGrid(input, output);
    output.name = name;
    output.isRealOnly = false;
    output.isImagOnly = false;
    return output;
  }

  getEquation(inputVar = 'f') {
    return `\\sqrt{${inputVar}}`;
  }

  static getMetadata() {
    return {
      id: 'sqrt',
      name: 'Square Root',
      symbol: '\\sqrt{f}',
      description: 'Compute the principal square root of a complex signal',
      category: 'Math',
      docPath: '/operationdoc/square-root.md',
      ...squareRootDefinition,
      parameters: [],
    };
  }
}
