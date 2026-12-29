/**
 * ConjugateOp - Compute complex conjugate of a signal
 *
 * Output real = re
 * Output imag = -im
 */

import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

export class ConjugateOp extends UnaryOperation {
  execute(input) {
    const dimension = input.real.length;
    return this.executeInto(input, {
      real: new Float64Array(dimension),
      imag: new Float64Array(dimension),
    });
  }

  /**
   * Execute into pre-allocated output buffers (zero allocation)
   */
  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    const real = input.real;
    const imag = input.imag;
    const dimension = real.length;

    for (let i = 0; i < dimension; i++) {
      output.real[i] = real[i];
      output.imag[i] = -imag[i];
    }

    copySampleGrid(input, output);
    output.isRealOnly = input.isRealOnly;
    output.isImagOnly = input.isImagOnly === true;
    output.name = `conj(${input.name || 'f'})`;
    return output;
  }

  getEquation(inputVar = 'f') {
    return `\\left(${inputVar}\\right)^*`;
  }

  static getMetadata() {
    return {
      id: 'conjugate',
      name: 'Complex Conjugate',
      symbol: 'f*',
      description: 'Compute the complex conjugate by negating the imaginary component.',
      category: 'Complex',
      docPath: '/operationdoc/conjugate.md',
      mathDefinition: 'f^* = f_{re} - \\imagunit \\, f_{im}',
      parameters: [],
    };
  }
}
