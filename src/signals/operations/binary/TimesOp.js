/**
 * TimesOp - Multiply two complex signals element-wise (Hadamard product)
 *
 * Output = inputA × inputB (element-wise complex multiplication)
 * (a+bi)(c+di) = (ac-bd) + i(ad+bc)
 */

import { boundedNonzeroFactors, boundedProductSum, productSumQuotient } from '../../../math/binaryParts.js';
import { BinaryOperation } from '../BinaryOperation.js';
import { arithmeticEquation, arithmeticName } from '../arithmeticEquations.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

export class TimesOp extends BinaryOperation {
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
      let a = realA[n], b = imagA[n], c = realB[n], d = imagB[n];
      if (boundedNonzeroFactors(a, b, c, d)) {
        output.real[n] = boundedProductSum(a, c, -b, d);
        output.imag[n] = boundedProductSum(a, d, b, c);
        continue;
      }
      const finiteA = Number.isFinite(a) && Number.isFinite(b);
      const finiteB = Number.isFinite(c) && Number.isFinite(d);
      if (finiteA && finiteB && a !== 0 && b !== 0 && c !== 0 && d !== 0) {
        output.real[n] = productSumQuotient(a, c, -b, d, 1, 0);
        output.imag[n] = productSumQuotient(a, d, b, c, 1, 0);
        continue;
      }
      // A finite axis multiplier acts like Scale. A missing component
      // must not reach its orthogonal component through a zero cross term.
      if (finiteA !== finiteB) {
        if (finiteA) {
          const re = a, im = b;
          a = c; b = d; c = re; d = im;
        }
        if (d === 0) {
          output.real[n] = a * c;
          output.imag[n] = b * c;
          continue;
        }
        if (c === 0) {
          output.real[n] = -b * d;
          output.imag[n] = a * d;
          continue;
        }
      }
      output.real[n] = a * c - b * d;
      output.imag[n] = a * d + b * c;
    }

    output.dimension = dimension;
    output.zeroCentered = inputA.zeroCentered ?? true;
    output.isRealOnly = (inputA.isRealOnly === true && inputB.isRealOnly === true) || (inputA.isImagOnly === true && inputB.isImagOnly === true);
    output.isImagOnly = (inputA.isRealOnly === true && inputB.isImagOnly === true) || (inputA.isImagOnly === true && inputB.isRealOnly === true);
    output.name = arithmeticName('multiply', inputA.name || 'f', inputB.name || 'g', this.params);
    return output;
  }

  getEquation(inputAVar = 'f', inputBVar = 'g') {
    return arithmeticEquation('multiply', inputAVar, inputBVar, this.params);
  }

  static getMetadata() {
    return {
      id: 'multiply',
      name: 'Multiply',
      symbol: '\\times',
      description: 'Multiply two complex signals element-wise (Hadamard product)',
      category: 'Arithmetic',
      docPath: '/operationdoc/multiply.md',
      mathDefinition: 'f(x) \\times g(x)',
      parameters: [],
    };
  }
}
