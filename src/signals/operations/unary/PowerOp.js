/**
 * PowerOp - Raise a complex signal to a power
 *
 * For complex z = r·e^(iθ):
 * z^n = r^n · e^(inθ)
 *
 * Uses principal phase and a real exponent.
 */

import { complexPowerInto } from '../../complexPower.js';
import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';
import { powerDefinition, powerParameterError, commonScalarEquation } from '../commonScalarDefinition.js';

export class PowerOp extends UnaryOperation {
  constructor(params = {}) {
    super();
    this.params = { n: 2 };
    this.setParams(params);
  }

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

    const { n } = this.params;

    complexPowerInto(real, imag, n, output.real, output.imag);

    const name = `(${input.name || 'f'})^${n}`;
    copySampleGrid(input, output);
    output.name = name;
    output.isRealOnly = n === 0 ||
      (input.isImagOnly === true && Number.isInteger(n) && n % 2 === 0) ||
      (input.isRealOnly === true && (Number.isInteger(n) || (Number.isFinite(input.minVal) && input.minVal >= 0)));
    output.isImagOnly = input.isImagOnly === true && n > 0 && Number.isInteger(n) && n % 2 !== 0;
    return output;
  }

  getEquation(inputVar = 'f') {
    return commonScalarEquation('power', inputVar, this.params);
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    const error = powerParameterError({ ...this.params, ...params });
    if (error) throw new RangeError(error);
    if (params.n !== undefined) this.params.n = params.n;
  }

  static getParameterError(params) { return powerParameterError(params); }

  clone() {
    return new PowerOp(this.getParams());
  }

  static getMetadata() {
    return {
      id: 'power',
      name: 'Power',
      symbol: 'f^n',
      description: 'Raise a complex signal to a power',
      category: 'Math',
      docPath: '/operationdoc/power.md',
      ...powerDefinition,
      parameters: [
        { name: 'n', displayName: 'Exponent', type: 'number', default: 2 },
      ],
    };
  }
}
