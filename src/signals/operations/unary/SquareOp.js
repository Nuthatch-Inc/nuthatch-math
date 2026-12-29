/**
 * SquareOp - Complex square of a signal
 *
 * Output = z² = (re² - im²) + i·(2·re·im)
 */

import { squareDefinition } from '../commonScalarDefinition.js';
import { complexSquareInto } from '../../complexSquare.js';
import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

export class SquareOp extends UnaryOperation {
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

    complexSquareInto(real, imag, output.real, output.imag);

    copySampleGrid(input, output);
    output.isRealOnly = input.isRealOnly === true || input.isImagOnly === true;
    output.isImagOnly = false;
    output.name = `(${input.name || 'f'})²`;
    return output;
  }

  getEquation(inputVar = 'f') {
    return `\\left(${inputVar}\\right)^2`;
  }

  static getMetadata() {
    return {
      id: 'square',
      name: 'Square',
      symbol: 'f²',
      description: 'Square a complex signal using its real and imaginary components.',
      category: 'Math',
      docPath: '/operationdoc/square.md',
      ...squareDefinition,
      parameters: [],
    };
  }
}
