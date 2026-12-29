/**
 * OffsetOp - Add a complex constant to a signal
 *
 * Output = f + (offsetReal + i·offsetImag)
 */

import { finiteAffineParameters, affineEquation, affinePlainEquation } from '../affineParameters.js';
import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

export class OffsetOp extends UnaryOperation {
  constructor(params = {}) {
    super();
    this.params = finiteAffineParameters(params, { offsetReal: 0, offsetImag: 0 });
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
    const { offsetReal, offsetImag } = this.params;
    const dimension = input.real.length;

    for (let i = 0; i < dimension; i++) {
      output.real[i] = input.real[i] + offsetReal;
      output.imag[i] = input.imag[i] + offsetImag;
    }

    copySampleGrid(input, output);
    output.isRealOnly = input.isRealOnly === true && offsetImag === 0;
    output.isImagOnly = input.isImagOnly === true && offsetReal === 0;
    output.name = affinePlainEquation('offset', input.name || 'f', this.params);
    return output;
  }

  getEquation(inputVar = 'f') {
    return affineEquation('offset', inputVar, this.params);
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    this.params = finiteAffineParameters(params, this.params);
  }

  clone() {
    return new OffsetOp(this.getParams());
  }

  static getMetadata() {
    return {
      id: 'offset',
      name: 'Offset',
      symbol: 'f+c',
      description: 'Add a complex constant offset to a signal',
      category: 'Arithmetic',
      docPath: '/operationdoc/offset.md',
      mathDefinition: 'f + c = (f_{\\text{re}} + c_{\\text{re}}) + \\imagunit(f_{\\text{im}} + c_{\\text{im}})',
      parameters: [
        {
          name: 'offsetReal',
          displayName: 'Real offset',
          type: 'number',
          default: 0,
        },
        {
          name: 'offsetImag',
          displayName: 'Imaginary offset',
          type: 'number',
          default: 0,
        },
      ],
    };
  }
}
