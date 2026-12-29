/**
 * MagnitudeOp - Compute magnitude (absolute value) of a complex signal
 *
 * Output real = |f| = sqrt(re² + im²)
 * Output imag = 0
 *
 * Parameters:
 * - squared: If true, output |f|² instead of |f|
 * - logarithm: If true, output log(|f|) or log(|f|²)
 */

import { complexMagnitudeValue } from '../../complexRepresentations.js';
import { representationBoolean, magnitudeEquation } from '../representationParameters.js';
import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

function magnitudeDefinition(params = {}) {
  const sum = 'f_{\\mathrm{re}}^2 + f_{\\mathrm{im}}^2';
  const right = params.logarithm
    ? (params.squared ? '' : '\\tfrac{1}{2}') + '\\ln\\left(' + sum + '\\right)'
    : params.squared ? sum : '\\sqrt{' + sum + '}';
  return magnitudeEquation('f', params) + ' = ' + right;
}

export class MagnitudeOp extends UnaryOperation {
  constructor(params = {}) {
    super();
    this.squared = false;
    this.logarithm = false;
    this.setParams(params);
  }

  execute(input) {
    return this.executeInto(input, {
      real: new Float64Array(input.real.length),
      imag: new Float64Array(input.real.length),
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
      const re = real[i];
      const im = imag[i];
      output.real[i] = complexMagnitudeValue(re, im, this.squared, this.logarithm);
      output.imag[i] = 0;
    }

    copySampleGrid(input, output);
    output.isRealOnly = true;
    output.isImagOnly = false;
    let name = `|${input.name || 'f'}|`;
    if (this.squared) name += '²';
    if (this.logarithm) name = `ln(${name})`;
    output.name = name;
    return output;
  }

  getEquation(inputVar = 'f') {
    return magnitudeEquation(inputVar, this.getParams());
  }

  getParams() {
    return { squared: this.squared, logarithm: this.logarithm };
  }

  setParams(params) {
    const squared = params.squared === undefined ? this.squared : representationBoolean(params.squared, 'Squared');
    const logarithm = params.logarithm === undefined ? this.logarithm : representationBoolean(params.logarithm, 'Logarithm');
    this.squared = squared;
    this.logarithm = logarithm;
  }

  clone() {
    return new MagnitudeOp(this.getParams());
  }

  static getMetadata() {
    return {
      id: 'magnitude',
      name: 'Magnitude',
      symbol: 'mag(f)',
      description: 'Compute the magnitude (absolute value) of a complex signal: |f| = √(re² + im²)',
      category: 'Complex',
      docPath: '/operationdoc/magnitude.md',
      mathDefinition: magnitudeDefinition(),
      getMathDefinition: magnitudeDefinition,
      complexNote: 'Output is real.',
      parameters: [
        {
          name: 'squared',
          displayName: 'Squared',
          type: 'boolean',
          default: false,
          description: 'Output squared magnitude |f|² instead of |f|',
        },
        {
          name: 'logarithm',
          displayName: 'Logarithm',
          type: 'boolean',
          default: false,
          description: 'Apply natural logarithm (ln); zero gives −Infinity',
        },
      ],
    };
  }
}
