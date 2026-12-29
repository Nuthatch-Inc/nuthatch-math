/**
 * HartleyTransformOp - Compute the Hartley Transform of a signal
 *
 * The Hartley transform uses the CAS kernel (cos + sin) and produces
 * a real-valued output from real-valued input. Self-inverse with unitary normalization.
 *
 * Mathematical definition:
 * H{f[x]} = ∫ CAS[2πξx] · f[x] dx
 * where CAS[θ] = cos[θ] + sin[θ]
 *
 * Computed from FFT:
 * H{f} = Re{F{f}} - Im{F{f}} for real f, applied to each channel of complex f.
 *
 * Parameters:
 * - normalization: 'rootN' | 'N' | 'none' - Normalization mode
 */

import { transformNormalization1D, validateTransformNormalization, hartleyEquation, hartleyDefinition } from '../transformNormalization.js';
import { UnaryOperation } from '../UnaryOperation.js';
import {
  independentFFT1D, restoreIndependentChannels1D, createInPlaceFFT1DWorkspace,
  NORMALIZE_ROOT_N, NORMALIZE_N, NORMALIZE_NONE,
} from '../../FFT1D.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';
import { writeHartleyChannel } from '../../transforms/hartley.js';
import { gcd } from '../../../math/gcd.js';
import { boundedProductSum, needsProductScaling, productSumQuotient } from '../../../math/binaryParts.js';
import { sampledRotation } from '../../../grid.js';

// For a pulse at the origin and one shifted pulse, form the Hartley
// weight first. A zero weight leaves even a tiny origin value intact.
// At weight −1 subtract the samples before normalization so two nearby
// values cannot round to the same normalized amplitude.
function writeOriginPair(samples, output, zeroCentered, normalization) {
  const n = samples.length;
  const origin = zeroCentered ? n >> 1 : 0;
  const dc = samples[origin];
  if (dc === 0 || !Number.isFinite(dc)) return false;
  let pulse = -1;
  for (let i = 0; i < n; i++) {
    if (i === origin || samples[i] === 0) continue;
    if (pulse >= 0) return false;
    pulse = i;
  }
  if (pulse < 0 || !Number.isFinite(samples[pulse])) return false;
  const amplitude = samples[pulse];
  const divisor = normalization === NORMALIZE_N ? n : normalization === NORMALIZE_ROOT_N ? Math.sqrt(n) : 1;
  const scale = needsProductScaling(dc) || needsProductScaling(amplitude);
  const stride = pulse - origin;
  const common = gcd(n, Math.abs(stride));
  const period = n / common;
  const step = stride / common;
  const value = weight => scale
    ? productSumQuotient(amplitude, weight, dc, 1, divisor, 0)
    : boundedProductSum(amplitude, weight, dc, 1) / divisor;
  // Half a period reverses both sine and cosine. Reuse the same angle.
  const opposite = period % 2 === 0;
  const count = opposite ? period / 2 : period;
  for (let i = 0; i < count; i++) {
    const [c, s] = sampledRotation((i - origin) * step, period);
    const weight = c + s;
    output[i] = value(weight);
    if (opposite) output[i + count] = value(-weight);
  }
  for (let filled = period; filled < n; filled *= 2) {
    output.copyWithin(filled, 0, Math.min(filled, n - filled));
  }
  return true;
}

// Each channel has its own cosine and sine sums. Even comparable peaks
// can hide a much smaller coefficient when two transforms share one FFT.
function transformChannel(samples, output, zeroCentered, normalization, workspace) {
  let i = 0;
  while (i < samples.length && samples[i] === 0) i++;
  if (i === samples.length) {
    output.fill(0);
    return;
  }
  if (writeOriginPair(samples, output, zeroCentered, normalization)) return;
  // Staging is consumed during the transform. Clear its imaginary
  // input on each pass, including after a previous nonzero spectrum.
  const zero = workspace.imagIn;
  zero.fill(0);
  const bands = independentFFT1D(samples, zero, zeroCentered, normalization,
    workspace, workspace, writeHartleyChannel);
  if (bands) restoreIndependentChannels1D(bands, { real: output, imag: zero });
  else writeHartleyChannel(workspace, output, zeroCentered);
}

export class HartleyTransformOp extends UnaryOperation {
  constructor(params = {}) {
    super({ ...params, normalization: validateTransformNormalization(params.normalization ?? 'rootN') });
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

    // Map normalization string to constant
    let normMode = NORMALIZE_ROOT_N;
    if (this.params.normalization === 'N') normMode = NORMALIZE_N;
    else if (this.params.normalization === 'none') normMode = NORMALIZE_NONE;

    if (input.isImagOnly === true) output.real.fill(0);
    else transformChannel(real, output.real, zeroCentered, normMode, this.fftWorkspace);
    if (input.isRealOnly === true) output.imag.fill(0);
    else transformChannel(imag, output.imag, zeroCentered, normMode, this.fftWorkspace);

    const name = `H[${input.name || 'f'}]`;
    output.dimension = dimension;
    output.zeroCentered = zeroCentered;
    output.fourierNormalization = this.params.normalization;
    output.name = name;
    output.isRealOnly = input.isRealOnly;
    output.isImagOnly = input.isImagOnly === true;
    return output;
  }

  getEquation(inputVar = 'f') {
    return hartleyEquation(inputVar, this.params.normalization);
  }

  setParams(params) {
    if (params.normalization !== undefined) validateTransformNormalization(params.normalization);
    super.setParams(params);
  }

  getParameterMetadata() {
    return [transformNormalization1D];
  }

  static getMetadata() {
    return {
      id: 'hartley',
      name: 'Hartley Transform',
      symbol: '\\mathcal{H}',
      description: 'Compute the Hartley Transform using the CAS kernel (cos + sin). Real input produces real output. Self-inverse with unitary normalization.',
      category: 'Transform',
      docPath: '/operationdoc/hartley.md',
      mathDefinition: hartleyDefinition(1),
      getMathDefinition: params => hartleyDefinition(1, params),
      parameters: [transformNormalization1D],
    };
  }
}
