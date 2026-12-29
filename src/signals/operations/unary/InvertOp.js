import { invertDefinition } from '../commonScalarDefinition.js';
import { complexReciprocalInto } from '../../complexReciprocal.js';
/**
 * InvertOp - Complex reciprocal of a signal
 *
 * Output = 1/z = z̄/|z|² = (re/(re²+im²), -im/(re²+im²))
 * For real-only signals: 1/x
 */

import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

export class InvertOp extends UnaryOperation {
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

    complexReciprocalInto(real, imag, output.real, output.imag);

    copySampleGrid(input, output);
    output.isRealOnly = input.isRealOnly;
    output.isImagOnly = input.isImagOnly === true;
    output.name = `1/${input.name || 'f'}`;
    return output;
  }

  getEquation(inputVar = 'f') {
    return `\\frac{1}{${inputVar}}`;
  }

  static getMetadata() {
    return {
      id: 'invert',
      name: 'Invert',
      symbol: '1/f',
      description: 'Take the reciprocal of each nonzero value and leave zeros unchanged.',
      category: 'Math',
      docPath: '/operationdoc/invert.md',
      ...invertDefinition,
      parameters: [],
    };
  }
}
