/**
 * ImagPartOp - Extract imaginary part of a complex signal
 *
 * Output real = im(f)
 * Output imag = 0
 */

import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

export class ImagPartOp extends UnaryOperation {
  execute(input) {
    const dimension = input.real.length;
    return this.executeInto(input, {
      real: new Float64Array(dimension),
      imag: new Float64Array(dimension),
    });
  }

  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    output.real.set(input.imag);
    output.imag.fill(0);
    copySampleGrid(input, output);
    output.isRealOnly = true;
    output.isImagOnly = false;
    output.name = `Im[${input.name || 'f'}]`;
    return output;
  }

  getEquation(inputVar = 'f') {
    return `\\Im\\{${inputVar}\\}`;
  }

  static getMetadata() {
    return {
      id: 'imag',
      name: 'Imaginary Part',
      symbol: 'Im',
      description: 'Extract the imaginary part of a complex signal',
      category: 'Complex',
      docPath: '/operationdoc/imag.md',
      mathDefinition: '\\Im\\{f\\} = f_{im}',
      complexNote: 'Output is real.',
      parameters: [],
    };
  }
}
