/**
 * SquaredMagnitudeOp - Compute squared magnitude of a complex signal
 *
 * Output real = |f|² = re² + im²
 * Output imag = 0
 */

import { complexSquaredMagnitude } from '../../complexRepresentations.js';
import { magnitudeEquation } from '../representationParameters.js';
import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

export class SquaredMagnitudeOp extends UnaryOperation {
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
      output.real[i] = complexSquaredMagnitude(input.real[i], input.imag[i]);
    }
    output.imag.fill(0);
    copySampleGrid(input, output);
    output.isRealOnly = true;
    output.isImagOnly = false;
    output.name = `|${input.name || 'f'}|^2`;
    return output;
  }

  getEquation(inputVar = 'f') {
    return magnitudeEquation(inputVar, { squared: true });
  }

  static getMetadata() {
    return {
      id: 'squaredMagnitude',
      name: 'Squared Magnitude',
      symbol: '|f|^2',
      description: 'Compute the squared magnitude of a complex signal: |f|² = re² + im²',
      category: 'Complex',
      docPath: '/operationdoc/squared-magnitude.md',
      mathDefinition: '|f|^2 = f_{re}^2 + f_{im}^2',
      complexNote: 'Output is real.',
      parameters: [],
    };
  }
}
