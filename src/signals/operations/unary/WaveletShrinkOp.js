/**
 * WaveletShrinkOp - Wavelet shrinkage / denoising operation
 *
 * Applies soft or hard thresholding to signal magnitudes for denoising.
 * Works on magnitude, preserves phase.
 *
 * Hard threshold: Output = 0 if |input| < threshold, else input (keep original)
 * Soft threshold: Output = sign(input) * max(0, |input| - threshold) (shrink toward zero)
 *
 * This is the classic wavelet denoising approach:
 * 1. Transform signal (FFT, wavelet, etc.)
 * 2. Threshold small coefficients (assumed noise)
 * 3. Inverse transform
 *
 * Soft thresholding produces smoother results by shrinking all coefficients.
 */

import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';
import { representationBoolean, shrinkEquation } from '../representationParameters.js';
import { createMagnitudeThresholdTest, magnitudeThresholdResidual } from '../thresholdParameters.js';
import { complexMagnitude } from '../../complexRepresentations.js';

function validateThreshold(threshold) {
  if (!Number.isFinite(threshold) || threshold < 0) {
    throw new RangeError('Wavelet Shrink threshold must be a finite nonnegative number');
  }
}

// Keep both rules in the reference definition. In the parameter panel
// show just the rule selected by Soft Threshold.
function shrinkDefinition(soft, alignment = '') {
  return soft
    ? `\\eta_S(f,T)${alignment}=\\operatorname{sgn}(f)\\allowbreak\\max(|f|-T,0)`
    : `\\eta_H(f,T)${alignment}=f\\,\\mathbf{1}_{|f|\\ge T}`;
}

export class WaveletShrinkOp extends UnaryOperation {
  constructor(params = {}) {
    super();
    this.params = { threshold: 0.1, soft: true };
    this.setParams(params);
  }

  execute(input) {
    return this.executeInto(input, {
      real: new Float64Array(input.real.length),
      imag: new Float64Array(input.real.length),
    });
  }

  getEquation(inputVar = 'f') {
    return shrinkEquation(inputVar, this.params);
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    if (params.threshold !== undefined) validateThreshold(params.threshold);
    if (params.soft !== undefined) representationBoolean(params.soft, 'Soft threshold');
    if (params.threshold !== undefined) this.params.threshold = params.threshold;
    if (params.soft !== undefined) this.params.soft = params.soft;
  }

  clone() {
    return new WaveletShrinkOp(this.getParams());
  }

  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    const threshold = this.params.threshold ?? 0.1;
    validateThreshold(threshold);
    const soft = representationBoolean(this.params.soft, 'Soft threshold');
    const dimension = input.real.length;
    const meetsCutoff = soft ? null : createMagnitudeThresholdTest(threshold);
    const previousBoundary = soft ? {} : null;

    for (let n = 0; n < dimension; n++) {
      const re = input.real[n];
      const im = input.imag[n];
      if (threshold === 0) {
        // Identity includes signed zeros and nonfinite components from Logarithm.
        output.real[n] = re;
        output.imag[n] = im;
        continue;
      }
      if (meetsCutoff) {
        // Preserve the established norm convention for NaN with infinity.
        const keep = meetsCutoff(re, im) ?? (complexMagnitude(re, im) >= threshold);
        output.real[n] = keep ? re : 0;
        output.imag[n] = keep ? im : 0;
        continue;
      }
      let magnitude = complexMagnitude(re, im);

      if (magnitude === 0) {
        output.real[n] = 0;
        output.imag[n] = 0;
        continue;
      }

      // Compute the shrink ratio in range. Even a norm just below the
      // largest finite cutoff can overflow in hypot. Halving both inputs
      // and the threshold preserves the ratio and the side of the cutoff.
      const overflow = magnitude === Infinity && Number.isFinite(re) && Number.isFinite(im);
      const tiny = magnitude < 2 ** -1022 && threshold <= 2 ** -1022;
      const gain = overflow ? .5 : tiny ? 2 ** 600 : 1;
      const r = re * gain, i = im * gain;
      if (gain !== 1) magnitude = complexMagnitude(r, i);
      const residual = magnitudeThresholdResidual(r, i, magnitude, threshold * gain, previousBoundary);
      if (residual > 0) {
        // A finite threshold has unit limiting scale for an infinite input.
        const scale = magnitude === Infinity ? 1 : residual / magnitude;
        output.real[n] = re * scale;
        output.imag[n] = im * scale;
      } else {
        output.real[n] = 0;
        output.imag[n] = 0;
      }
    }

    const type = soft ? 'soft' : 'hard';
    output.name = `shrink_${type}(${input.name || 'f'}, ${threshold})`;
    output.isRealOnly = input.isRealOnly;
    output.isImagOnly = input.isImagOnly === true;
    copySampleGrid(input, output);
    return output;
  }

  static getMetadata() {
    return {
      id: 'waveletShrink',
      name: 'Wavelet Shrink',
      symbol: '\\eta',
      description: 'Wavelet shrinkage denoising: soft or hard thresholding based on magnitude',
      category: 'Nonlinear',
      docPath: '/operations/nonlinear/waveletShrink.md',
      mathDefinition: `\\begin{aligned}${shrinkDefinition(true, '&')}\\\\${shrinkDefinition(false, '&')}\\end{aligned}`,
      getMathDefinition: ({ soft = true } = {}) => shrinkDefinition(soft),
      complexNote: 'Kept samples retain their phase. For nonzero f, sgn(f) = f/|f|. At zero, sgn(0) = 0.',
      parameters: [
        {
          name: 'threshold',
          displayName: 'Threshold',
          type: 'number',
          default: 0.1,
          min: 0,
          step: 0.01,
          description: 'Magnitude cutoff for shrinkage',
        },
        {
          name: 'soft',
          displayName: 'Soft Threshold',
          type: 'boolean',
          default: true,
          description: 'Shrink toward zero (vs hard cutoff)',
        },
      ],
    };
  }
}
