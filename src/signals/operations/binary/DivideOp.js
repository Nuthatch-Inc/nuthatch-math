/**
 * DivideOp - Divide two complex signals element-wise
 *
 * Output = inputA / inputB (element-wise complex division)
 * (a+bi)/(c+di) = [(ac+bd) + i(bc-ad)] / (c²+d²)
 */

import { regularizedComplexDivisionInto } from '../../regularizedComplexDivision.js';
import { BinaryOperation } from '../BinaryOperation.js';
import { arithmeticEquation, arithmeticName } from '../arithmeticEquations.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';
import { validateDivisionEpsilon } from '../validateDivisionEpsilon.js';

export class DivideOp extends BinaryOperation {
  constructor(params = {}) {
    super();
    this.params = {
      epsilon: params.epsilon ?? 1e-10, // Prevent division by zero
    };
    validateDivisionEpsilon(this.params.epsilon);
  }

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
    validateDivisionEpsilon(this.params.epsilon);
    validatePointwiseBuffers(inputA, output, inputB);
    const realA = inputA.real;
    const imagA = inputA.imag;
    const realB = inputB.real;
    const imagB = inputB.imag;
    const dimension = realA.length;
    const { epsilon } = this.params;

    regularizedComplexDivisionInto(realA, imagA, realB, imagB, epsilon, output.real, output.imag);

    output.dimension = dimension;
    output.zeroCentered = inputA.zeroCentered ?? true;
    output.isRealOnly = (inputA.isRealOnly === true && inputB.isRealOnly === true) || (inputA.isImagOnly === true && inputB.isImagOnly === true);
    output.isImagOnly = (inputA.isRealOnly === true && inputB.isImagOnly === true) || (inputA.isImagOnly === true && inputB.isRealOnly === true);
    output.name = arithmeticName('divide', inputA.name || 'f', inputB.name || 'g', this.params);
    return output;
  }

  getEquation(inputAVar = 'f', inputBVar = 'g') {
    return arithmeticEquation('divide', inputAVar, inputBVar, this.params);
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    if (params.epsilon !== undefined) validateDivisionEpsilon(params.epsilon);
    if (params.epsilon !== undefined) this.params.epsilon = params.epsilon;
  }

  clone() {
    return new DivideOp(this.getParams());
  }

  static getMetadata() {
    return {
      id: 'divide',
      name: 'Divide',
      symbol: '\\div',
      description: 'Divide two complex signals element-wise',
      category: 'Arithmetic',
      docPath: '/operationdoc/divide.md',
      mathDefinition: '\\frac{f\\,\\overline{g}}{\\max(|g|^2,\\epsilon)}',
      parameters: [
        {
          name: 'epsilon',
          displayName: 'Epsilon',
          type: 'number',
          default: 1e-10,
          min: Number.MIN_VALUE,
          description: 'Positive floor for squared denominator magnitude |g|²',
        },
      ],
    };
  }
}
