import { hilbertLessonDefinition, validateCalculusParameters, calculusParameterError, calculusEquation } from '../calculusDefinition.js';
/**
 * HilbertTransformOp - Compute the Hilbert Transform of a signal
 *
 * Combine the Hilbert transform with the original input to form the analytic signal.
 * It applies a -90° phase shift to positive frequencies and +90° to negative frequencies.
 *
 * Mathematical definition:
 * Ĥ{f}(t) = (1/π) P.V. ∫ f(τ)/(t-τ) dτ
 *
 * In frequency domain:
 * H(ω) = -i·sgn(ω)·F(ω)
 *
 * Parameters:
 * - analytic: boolean - Return analytic signal (f + i·Ĥ{f}) instead of just Ĥ{f}
 */

import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { filterFFT1D, createInPlaceFFT1DWorkspace } from '../../FFT1D.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

function addScaled(original, scaled, gain) {
  const value = scaled / gain;
  // A Hilbert component can overflow by itself while cancellation in f+iH(f)
  // leaves a finite result. Add in scaled units only when actually needed.
  return Number.isFinite(value) ? original + value : (original * gain + scaled) / gain;
}

function applyHilbertMask({ real, imag }, centered) {
  const n = real.length, half = n >> 1;
  for (let i = 0; i < n; i++) {
    const frequency = centered ? i - half : i <= half ? i : i - n;
    if (frequency === 0 || 2 * Math.abs(frequency) === n) {
      real[i] = imag[i] = 0;
    } else {
      const re = real[i];
      real[i] = frequency > 0 ? imag[i] : -imag[i];
      imag[i] = frequency > 0 ? -re : re;
    }
  }
}

export class HilbertTransformOp extends UnaryOperation {
  constructor(params = {}) {
    super({ ...params, analytic: params.analytic ?? false });
    validateCalculusParameters('hilbert', params);
  }

  execute(input) {
    return this.executeInto(input, {
      real: new Float64Array(input.real.length),
      imag: new Float64Array(input.real.length),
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

    const analytic = this.params.analytic;
    const realOnly = input.isRealOnly === true;
    const imagOnly = input.isImagOnly === true;
    const result = analytic ? this.fftWorkspace : output;
    const bands = filterFFT1D(real, imag, zeroCentered, this.fftWorkspace, result, applyHilbertMask);
    if (bands) {
      const { gain, weak, weakGain } = bands;
      for (let i = 0; i < dimension; i++) {
        const hr = bands.real[i], hi = bands.imag[i];
        const weakR = weak ? weak.real[i] / weakGain : 0;
        const weakI = weak ? weak.imag[i] / weakGain : 0;
        output.real[i] = analytic ? addScaled(real[i], -hi, gain) - weakI : hr / gain + weakR;
        output.imag[i] = analytic ? addScaled(imag[i], hr, gain) + weakR : hi / gain + weakI;
      }
    } else {
      if (analytic) {
        for (let i = 0; i < dimension; i++) {
          output.real[i] = realOnly ? real[i] : real[i] - result.imag[i];
          output.imag[i] = imagOnly ? imag[i] : imag[i] + result.real[i];
        }
      } else {
        // The complex FFT can leave roundoff in a structurally absent channel.
        if (realOnly) output.imag.fill(0);
        if (imagOnly) output.real.fill(0);
      }
    }

    copySampleGrid(input, output);
    output.name = analytic ? `Analytic[${input.name || 'f'}]` : `Ĥ[${input.name || 'f'}]`;
    output.isRealOnly = !analytic && realOnly;
    output.isImagOnly = !analytic && imagOnly;
    return output;
  }

  getEquation(inputVar = 'f') {
    return calculusEquation('hilbert', inputVar, this.params);
  }

  setParams(params) {
    validateCalculusParameters('hilbert', params);
    if (params.analytic !== undefined) this.params.analytic = params.analytic;
  }

  getParameterMetadata() {
    return [
      {
        name: 'analytic',
        displayName: 'Analytic Signal',
        type: 'boolean',
        default: false,
        description: 'Return the analytic signal instead of only the Hilbert transform.',
      },
    ];
  }

  static getParameterError(params) { return calculusParameterError('hilbert', params, 1); }

  static getMetadata() {
    return {
      id: 'hilbert',
      name: 'Hilbert Transform',
      symbol: '\\hat{H}',
      description: 'Compute the Hilbert transform, which applies a 90° phase shift. Optionally returns the analytic signal.',
      category: 'Transform',
      docPath: '/operationdoc/hilbert.md',
      mathDefinition: hilbertLessonDefinition(),
      getMathDefinition: hilbertLessonDefinition,
      parameters: [
        {
          name: 'analytic',
          displayName: 'Analytic Signal',
          type: 'boolean',
          default: false,
          description: 'Return analytic signal',
        },
      ],
    };
  }
}
