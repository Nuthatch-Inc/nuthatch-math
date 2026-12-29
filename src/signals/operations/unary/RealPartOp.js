/**
 * RealPartOp - Extract real part of a complex signal
 *
 * Output real = re(f)
 * Output imag = 0
 */

import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

export class RealPartOp extends UnaryOperation {
  execute(input) {
    const dimension = input.real.length;
    return this.executeInto(input, {
      real: new Float64Array(dimension),
      imag: new Float64Array(dimension),
    });
  }

  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    output.real.set(input.real);
    output.imag.fill(0);
    copySampleGrid(input, output);
    output.isRealOnly = true;
    output.isImagOnly = false;
    output.name = `Re[${input.name || 'f'}]`;
    return output;
  }

  getEquation(inputVar = 'f') {
    return `\\Re\\{${inputVar}\\}`;
  }

  static getMetadata() {
    return {
      id: 'real',
      name: 'Real Part',
      symbol: 'Re',
      description: 'Extract the real part of a complex signal',
      category: 'Complex',
      docPath: '/operationdoc/real.md',
      mathDefinition: '\\Re\\{f\\} = f_{re}',
      complexNote: 'Output is real.',
      parameters: [],
    };
  }
}
