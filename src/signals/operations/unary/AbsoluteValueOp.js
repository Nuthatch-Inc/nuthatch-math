/**
 * AbsoluteValueOp - Compute absolute value of real and imaginary parts separately
 *
 * Output real = |re|
 * Output imag = |im|
 *
 * Note: This is different from MagnitudeOp which computes sqrt(re² + im²)
 */

import { componentAbsEquation } from '../sampleReductionEquations.js';
import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

export class AbsoluteValueOp extends UnaryOperation {
  execute(input) {
    const dimension = input.real.length;
    return this.executeInto(input, {
      real: new Float64Array(dimension),
      imag: new Float64Array(dimension),
    });
  }

  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    const dimension = input.real.length;
    for (let i = 0; i < dimension; i++) {
      output.real[i] = Math.abs(input.real[i]);
      output.imag[i] = Math.abs(input.imag[i]);
    }
    copySampleGrid(input, output);
    output.isRealOnly = input.isRealOnly;
    output.isImagOnly = input.isImagOnly === true;
    output.name = `abs(${input.name || 'f'})`;
    return output;
  }

  getEquation(inputVar = 'f') {
    return componentAbsEquation(inputVar);
  }

  static getMetadata() {
    return {
      id: 'abs',
      name: 'Absolute Value',
      symbol: 'abs',
      description: 'Compute absolute value of real and imaginary parts separately',
      category: 'Arithmetic',
      docPath: '/operationdoc/abs.md',
      mathDefinition: '\\text{abs}(f) = |f_{re}| + \\imagunit \\cdot |f_{im}|',
      complexNote: 'Component-wise. For complex magnitude |f|, use Magnitude operation.',
      parameters: [],
    };
  }
}
