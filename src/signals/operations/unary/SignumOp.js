import { signDefinition, SIGN_MODE_PARAMETER, signMode, signEquation } from '../signDefinitions.js';
import { complexUnitPhasorInto } from '../../complexUnitPhasor.js';
/**
 * SignumOp - Compute the sign function of a signal
 *
 * For real signals: output = -1 if x < 0, 0 if x = 0, +1 if x > 0
 * Component mode: sgn(re) + i*sgn(im). Unit mode: z/|z|, with zero → zero.
 */

import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

export class SignumOp extends UnaryOperation {
  constructor(params = {}) { super({ mode: signMode(params.mode) }); }
  setParams(params) { this.params = { mode: signMode(params.mode === undefined ? this.params.mode : params.mode) }; }
  getParameterMetadata() { return [SIGN_MODE_PARAMETER]; }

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
    if (this.params.mode === 'unit') {
      complexUnitPhasorInto(input.real, input.imag, output.real, output.imag);
    } else for (let i = 0; i < dimension; i++) {
      output.real[i] = Math.sign(input.real[i]);
      output.imag[i] = Math.sign(input.imag[i]);
    }
    copySampleGrid(input, output);
    output.isRealOnly = input.isRealOnly;
    output.isImagOnly = input.isImagOnly === true;
    output.name = signEquation(input.name || 'f', this.params.mode, false);
    return output;
  }

  getEquation(inputVar = 'f') {
    return signEquation(inputVar, this.params.mode);
  }

  static getMetadata() {
    return {
      id: 'sgn',
      name: 'Sign',
      symbol: 'sgn',
      description: 'Keep component polarity or normalize each complex sample to a unit phasor.',
      category: 'Math',
      docPath: '/operationdoc/sgn.md',
      mathDefinition: signDefinition(),
      getMathDefinition: signDefinition,
      parameters: [SIGN_MODE_PARAMETER],
    };
  }
}
