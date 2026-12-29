/**
 * NegateOp - Negate a signal (multiply by -1)
 *
 * Output real = -re
 * Output imag = -im
 */

import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

export class NegateOp extends UnaryOperation {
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
      output.real[i] = -real[i];
      output.imag[i] = -imag[i];
    }

    copySampleGrid(input, output);
    output.isRealOnly = input.isRealOnly;
    output.isImagOnly = input.isImagOnly === true;
    output.name = `-(${input.name || 'f'})`;
    return output;
  }

  getEquation(inputVar = 'f') {
    return `-\\left(${inputVar}\\right)`;
  }

  static getMetadata() {
    return {
      id: 'negate',
      name: 'Negate',
      symbol: '-f',
      description: 'Negate a signal (multiply by -1)',
      category: 'Arithmetic',
      docPath: '/operationdoc/negate.md',
      mathDefinition: '-f = -f_{re} - \\imagunit \\, f_{im}',
      parameters: [],
    };
  }
}
