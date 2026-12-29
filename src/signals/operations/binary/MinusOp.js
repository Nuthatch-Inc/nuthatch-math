/**
 * MinusOp - Subtract two complex signals element-wise
 *
 * Output = inputA - inputB
 */

import { BinaryOperation } from '../BinaryOperation.js';
import { arithmeticEquation, arithmeticName } from '../arithmeticEquations.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

export class MinusOp extends BinaryOperation {
  execute(inputA, inputB) {
    const dimension = inputA.real.length;
    return this.executeInto(inputA, inputB, {
      real: new Float64Array(dimension),
      imag: new Float64Array(dimension),
    });
  }

  /**
   * Execute into pre-allocated output buffers (zero allocation)
   */
  executeInto(inputA, inputB, output) {
    validatePointwiseBuffers(inputA, output, inputB);
    const realA = inputA.real;
    const imagA = inputA.imag;
    const realB = inputB.real;
    const imagB = inputB.imag;
    const dimension = realA.length;

    for (let n = 0; n < dimension; n++) {
      output.real[n] = realA[n] - realB[n];
      output.imag[n] = imagA[n] - imagB[n];
    }

    output.dimension = dimension;
    output.zeroCentered = inputA.zeroCentered ?? true;
    output.isRealOnly = inputA.isRealOnly === true && inputB.isRealOnly === true;
    output.isImagOnly = inputA.isImagOnly === true && inputB.isImagOnly === true;
    output.name = arithmeticName('subtract', inputA.name || 'f', inputB.name || 'g', this.params);
    return output;
  }

  getEquation(inputAVar = 'f', inputBVar = 'g') {
    return arithmeticEquation('subtract', inputAVar, inputBVar, this.params);
  }

  static getMetadata() {
    return {
      id: 'subtract',
      name: 'Subtract',
      symbol: '-',
      description: 'Subtract two complex signals element-wise',
      category: 'Arithmetic',
      docPath: '/operationdoc/subtract.md',
      mathDefinition: 'f(x) - g(x)',
      parameters: [],
    };
  }
}
