/**
 * PowerSpectrumOp - Compute the Power Spectrum of a signal
 *
 * The power spectrum shows the distribution of power across frequencies.
 * It's computed as |FFT{f}|², the squared magnitude of the Fourier transform.
 *
 * Mathematical definition:
 * P[ξ] = |F[ξ]|² = Re{F[ξ]}² + Im{F[ξ]}²
 *
 * Parameters:
 * - normalize: boolean - Divide by sample count for mean-square power per bin
 */

import { validatePowerSpectrumNormalize, powerSpectrumEquation, powerSpectrumFormulas } from '../powerSpectrumDefinition.js';
import { complexSquaredMagnitude } from '../../complexRepresentations.js';
import { UnaryOperation } from '../UnaryOperation.js';
import { computeFFT1D, createInPlaceFFT1DWorkspace, NORMALIZE_ROOT_N, NORMALIZE_N } from '../../FFT1D.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

export class PowerSpectrumOp extends UnaryOperation {
  constructor(params = {}) {
    super({ ...params, normalize: validatePowerSpectrumNormalize(params.normalize) });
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
    if (this.fftWorkspace?.realIn.length !== input.real.length) {
      this.fftWorkspace = createInPlaceFFT1DWorkspace(input.real.length);
    }
    const real = input.real;
    const imag = input.imag;
    const zeroCentered = input.zeroCentered ?? true;
    const dimension = real.length;

    // Normalize before squaring to avoid avoidable intermediate overflow.
    const fftResult = computeFFT1D(real, imag, zeroCentered, false,
      this.params.normalize ? NORMALIZE_N : NORMALIZE_ROOT_N, this.fftWorkspace);

    // Compute power spectrum: |F|² = Re² + Im²

    for (let i = 0; i < dimension; i++) {
      const re = fftResult.real[i];
      const im = fftResult.imag[i];
      output.real[i] = complexSquaredMagnitude(re, im);
      output.imag[i] = 0;
    }

    const name = `PowerSpectrum[${input.name || 'f'}]`;
    output.dimension = dimension;
    output.zeroCentered = zeroCentered;
    output.name = name;
    output.isRealOnly = true;
    output.isImagOnly = false;
    return output;
  }

  getEquation(inputVar = 'f') {
    return powerSpectrumEquation(inputVar, this.params.normalize);
  }

  setParams(params) {
    const normalize = params.normalize === undefined ? this.params.normalize : validatePowerSpectrumNormalize(params.normalize);
    this.params = { ...this.params, ...params, normalize };
  }

  getParameterMetadata() {
    return [
      {
        name: 'normalize',
        displayName: 'Normalize',
        type: 'boolean',
        default: false,
        description: 'Divide by sample count for mean-square power per bin',
      },
    ];
  }

  static getMetadata() {
    return {
      id: 'powerSpectrum',
      name: 'Power Spectrum',
      symbol: 'P',
      description: 'Compute the power spectrum |FFT{f}|². Shows power distribution across frequencies.',
      category: 'Transform',
      docPath: '/operationdoc/power-spectrum.md',
      ...powerSpectrumFormulas(1),
      parameters: [
        {
          name: 'normalize',
          displayName: 'Normalize',
          type: 'boolean',
          default: false,
          description: 'Divide by sample count for mean-square power per bin',
        },
      ],
    };
  }
}
