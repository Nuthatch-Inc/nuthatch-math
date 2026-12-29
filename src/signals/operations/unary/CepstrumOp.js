import { cepstrumParameters, cepstrumEquation, cepstrumLessonDefinition, CEPSTRUM_LOG_FLOOR } from '../cepstrumDefinition.js';
import { normalizeComplexInto } from '../normalizationDivisors.js';
import { logComplexMagnitude } from '../../logComplexMagnitude.js';
import { complexPhase } from '../../complexRepresentations.js';
/**
 * CepstrumOp - Compute the Cepstrum of a signal
 *
 * The cepstrum is the inverse FFT of the log magnitude spectrum.
 * It's useful for pitch detection, echo detection, and separating
 * convolved signals (e.g., source and filter in speech).
 *
 * Mathematical definition:
 * Real cepstrum: c[n] = IFFT{log(|FFT{f}|)}
 * Complex cepstrum: c[n] = IFFT{log|FFT{f}| + i·unwrapped phase} (circular delay removed)
 *
 * Parameters:
 * - complex: boolean - Compute complex cepstrum (unwraps phase; removes circular delay)
 */

import { alignCepstrumEcho, cepstrumTaps, clearCepstrumNulls, unwrapCepstrumPhase, writeImpulseCepstrum } from '../cepstrumPhase.js';
import { UnaryOperation } from '../UnaryOperation.js';
import { computeFFT1D, createInPlaceFFT1DWorkspace, NORMALIZE_NONE, NORMALIZE_N } from '../../FFT1D.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

export class CepstrumOp extends UnaryOperation {
  constructor(params = {}) {
    super(cepstrumParameters(params));
  }

  setParams(params) { this.params = cepstrumParameters({ ...this.params, ...params }); }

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

    const origin = zeroCentered ? Math.floor(dimension / 2) : 0;
    const taps = cepstrumTaps(real, imag);
    if (taps?.second === -1) {
      writeImpulseCepstrum(real, imag, this.params.complex, output, origin, taps.first);
    } else {
      // Normalize before FFT to avoid overflow, then restore scale inside the log.
      // Reuse the audited normalization kernel and existing FFT staging arrays.
      const { realIn, imagIn } = this.fftWorkspace;
      const { scale, norm } = normalizeComplexInto(real, imag, realIn, imagIn, 'peak');
      const logScale = Math.log(scale) + Math.log(norm);
      const aligned = taps && this.params.complex && alignCepstrumEcho(taps, realIn, imagIn, dimension, origin);
      const fftResult = computeFFT1D(realIn, imagIn, zeroCentered, false, NORMALIZE_NONE, this.fftWorkspace);

      if (taps && !aligned) clearCepstrumNulls(taps, real, imag, fftResult, dimension, origin);
      const { real: logReal, imag: logImag } = fftResult;

      for (let i = 0; i < dimension; i++) {
        const re = logReal[i], im = logImag[i];
        // A documented magnitude floor makes spectral zeros finite.
        logReal[i] = Math.max(logComplexMagnitude(re, im) + logScale, CEPSTRUM_LOG_FLOOR);
        logImag[i] = this.params.complex ? complexPhase(re, im) : 0;
      }
      if (this.params.complex) {
        unwrapCepstrumPhase(logImag, dimension, 1, origin);
      }

      // Inverse FFT to get cepstrum
      computeFFT1D(logReal, logImag, zeroCentered, true, NORMALIZE_N, this.fftWorkspace, output);
    }

    const name = this.params.complex
      ? `ComplexCepstrum[${input.name || 'f'}]`
      : `Cepstrum[${input.name || 'f'}]`;

    output.dimension = dimension;
    output.zeroCentered = zeroCentered;
    output.name = name;
    output.isRealOnly = !this.params.complex && (input.isRealOnly === true || input.isImagOnly === true);
    output.isImagOnly = false;
    return output;
  }

  getEquation(inputVar = 'f') { return cepstrumEquation(inputVar, this.params); }

  getParameterMetadata() {
    return [
      {
        name: 'complex',
        type: 'boolean',
        default: false,
        description: 'Compute complex cepstrum (unwraps phase; removes circular delay)',
      },
    ];
  }

  static getMetadata() {
    return {
      id: 'cepstrum',
      name: 'Cepstrum',
      symbol: 'Cep',
      description: 'Compute the cepstrum (inverse FFT of log magnitude spectrum). Useful for pitch detection and echo analysis.',
      category: 'Transform',
      docPath: '/operationdoc/cepstrum.md',
      mathDefinition: cepstrumLessonDefinition(),
      getMathDefinition: cepstrumLessonDefinition,
      complexNote: 'The phase term is zero in magnitude mode. Complex mode unwraps phase and removes circular delay.',
      parameters: [
        {
          name: 'complex',
          displayName: 'Complex',
          type: 'boolean',
          default: false,
          description: 'Compute complex cepstrum (unwrapped phase)',
        },
      ],
    };
  }
}
