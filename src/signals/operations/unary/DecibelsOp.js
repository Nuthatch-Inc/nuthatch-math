/**
 * DecibelsOp - Convert signal magnitude to decibels
 *
 * Computes 20·log₁₀(|f|), commonly used for displaying
 * frequency response and power spectra.
 *
 * Mathematical definition:
 * dB = 20·log₁₀(|f|)
 *
 * For power: dB = 10·log₁₀(|f|²) = 20·log₁₀(|f|)
 *
 * Parameters:
 * - reference: number - Reference value for 0 dB (default: 1.0)
 * - floor: number - Minimum dB value to prevent -Infinity (default: -120)
 */

import { complexAmplitudeDecibels } from '../../complexRepresentations.js';
import { decibelsEquation } from '../representationParameters.js';
import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

export class DecibelsOp extends UnaryOperation {
  constructor(params = {}) {
    super({ reference: 1, floor: -120 });
    this.setParams(params);
  }

  setParams(params) {
    const reference = params.reference ?? this.params.reference;
    if (!Number.isFinite(reference) || reference <= 0) {
      throw new RangeError('Decibel reference must be a positive finite number');
    }
    const floor = params.floor ?? this.params.floor;
    if (!Number.isFinite(floor)) throw new RangeError('Decibel floor must be a finite number');
    super.setParams({ ...params, reference, floor });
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
    const dimension = real.length;


    const logRef = (20 / Math.LN10) * Math.log(this.params.reference);

    for (let i = 0; i < dimension; i++) {
      const re = real[i];
      const im = imag[i];
      output.real[i] = complexAmplitudeDecibels(re, im, logRef, this.params.floor);
      output.imag[i] = 0;
    }

    const name = `dB[${input.name || 'f'}]`;
    copySampleGrid(input, output);
    output.name = name;
    output.isRealOnly = true;
    output.isImagOnly = false;
    return output;
  }

  getEquation(inputVar = 'f') {
    return decibelsEquation(inputVar, this.params);
  }

  getParameterMetadata() {
    return [
      {
        name: 'reference',
        displayName: 'Reference',
        type: 'number',
        default: 1.0,
        min: Number.MIN_VALUE,
        description: 'Reference value for 0 dB',
      },
      {
        name: 'floor',
        displayName: 'Floor',
        type: 'number',
        default: -120,
        description: 'Minimum dB value (prevents -Infinity)',
      },
    ];
  }

  static getMetadata() {
    return {
      id: 'decibels',
      name: 'Decibels',
      symbol: 'dB',
      description: 'Convert magnitude to decibels: 20·log₁₀(|f|). Useful for displaying frequency response.',
      category: 'Math',
      docPath: '/operationdoc/decibels.md',
      mathDefinition: '\\text{dB} = \\max(d_{\\min},20 \\log_{10}\\left(\\frac{|f|}{f_{ref}}\\right))',
      complexNote: 'Output is real.',
      parameters: [
        {
          name: 'reference',
          displayName: 'Reference',
          type: 'number',
          default: 1.0,
          min: Number.MIN_VALUE,
          description: 'Positive amplitude reference for 0 dB',
        },
        {
          name: 'floor',
          displayName: 'Floor',
          type: 'number',
          default: -120,
          description: 'Minimum dB value',
        },
      ],
    };
  }
}
