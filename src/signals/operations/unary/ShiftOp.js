/**
 * ShiftOp - Circular shift a signal by a specified amount
 *
 * Whole samples use a circular permutation. Fractional offsets delay
 * the periodic Fourier interpolant on the signed frequency grid.
 * Positive shift moves the signal to the right (delay)
 * Negative shift moves the signal to the left (advance)
 */

import {
  computeFFT1D, createInPlaceFFT1DWorkspace, independentFFT1D, restoreIndependentChannels1D,
  NORMALIZE_NONE, NORMALIZE_N,
} from '../../FFT1D.js';
import { SampleSum } from '../../sampleStatistics.js';
import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';
import { shiftEquation } from '../reorderingEquations.js';

function shiftDefinition({ shift = 0 } = {}) {
  return Number.isInteger(shift)
    ? 'g[n] = f[(n - \\tau) \\bmod N]'
    : 'G[k] = F[k]\\allowbreak e^{-\\imagunit 2\\pi k\\tau/N},\\allowbreak{\\; -\\tfrac N2 \\le k < \\tfrac N2}';
}

// The input and destination have equal lengths and cannot overlap.
// Use contiguous typed-array copies where they amortize the cost of
// creating a view. Short spans and plain arrays need no temporary slice.
function copySpan(source, first, destination, offset, count) {
  const { real, imag } = source;
  if (count >= 192 && real.subarray && imag.subarray && destination.real.set && destination.imag.set) {
    destination.real.set(count === real.length ? real : real.subarray(first, first + count), offset);
    destination.imag.set(count === imag.length ? imag : imag.subarray(first, first + count), offset);
    return;
  }
  for (let i = 0; i < count; i++) {
    destination.real[offset + i] = real[first + i];
    destination.imag[offset + i] = imag[first + i];
  }
}

// Shared by whole-pixel shifts in Operator 2D.
export function validateShift(shift) {
  if (!Number.isSafeInteger(shift)) {
    throw new RangeError('Shift requires a safe integer number of samples.');
  }
  return shift;
}

function validateDelay(shift) {
  if (!Number.isFinite(shift) || Math.abs(shift) > Number.MAX_SAFE_INTEGER) {
    throw new RangeError('Shift requires a finite number of samples within the safe integer range.');
  }
  return shift;
}

// A signed pair of Fourier bins takes opposite phases. The unpaired bin
// at -1/2 cycle/sample takes +πf, including its imaginary part.
function delaySpectrum(fft, fraction) {
  const { real, imag } = fft;
  const n = real.length;
  for (let k = 1; 2 * k < n; k++) {
    const angle = -2 * Math.PI * (k / n) * fraction;
    const c = Math.cos(angle), s = Math.sin(angle);
    const re = real[k], im = imag[k];
    real[k] = c * re - s * im;
    imag[k] = s * re + c * im;
    const j = n - k, negRe = real[j], negIm = imag[j];
    real[j] = c * negRe + s * negIm;
    imag[j] = c * negIm - s * negRe;
  }
  if (n % 2 === 0) {
    const k = n / 2, re = real[k], im = imag[k];
    const c = Math.abs(fraction) === .5 ? 0 : Math.cos(Math.PI * fraction);
    const s = Math.sin(Math.PI * fraction);
    real[k] = c * re - s * im;
    imag[k] = s * re + c * im;
  }
  computeFFT1D(real, imag, false, true, NORMALIZE_N, fft);
}

// For one real input, the *entire* other output channel is an alternating
// sequence. Evaluate its coefficient on the range-protected input so FFT
// roundoff cannot become a false signal or erase a much smaller channel.
function nyquistSine(samples, fraction) {
  if (samples.length % 2) return 0;
  const sum = new SampleSum(samples.length);
  for (let i = 0; i < samples.length; i += 2) {
    sum.add(samples[i]);
    sum.add(-samples[i + 1]);
  }
  return sum.value() * Math.sin(Math.PI * fraction);
}

function delayChannel(fft, samples, _centered, options) {
  const sine = nyquistSine(samples, options.fraction);
  if (sine !== 0) (options.cross ??= new Map()).set(samples, sine);
  delaySpectrum(fft, options.fraction);
  samples.set(fft.real);
}

function delayFraction(input, fft, fraction) {
  // Storage order works for either origin. The integer translation of the
  // coordinate origin commutes with a circular delay.
  const { real, imag } = input;
  const options = { fraction };
  const bands = independentFFT1D(real, imag, false, NORMALIZE_NONE, fft, fft,
    delayChannel, options);
  if (bands) {
    // The two channels are independent except for the Nyquist sine term.
    // Couple them in the scaled units before restoring the time-domain gain.
    const { cross } = options;
    for (const band of bands.weak ? [bands, bands.weak] : [bands]) {
      const re = cross?.get(band.real) ?? 0, im = cross?.get(band.imag) ?? 0;
      if (re === 0 && im === 0) continue;
      for (let i = 0; i < real.length; i += 2) {
        band.real[i] -= im;
        band.real[i + 1] += im;
        band.imag[i] += re;
        band.imag[i + 1] -= re;
      }
    }
    restoreIndependentChannels1D(bands, fft);
    return Boolean(cross);
  }
  delaySpectrum(fft, fraction);
  const realOnly = input.isRealOnly || !imag.some(value => value !== 0);
  if (!realOnly && !input.isImagOnly && real.some(value => value !== 0)) return false;
  const sine = realOnly ? nyquistSine(real, fraction) : -nyquistSine(imag, fraction);
  const other = realOnly ? fft.imag : fft.real;
  if (sine === 0) other.fill(0);
  else for (let i = 0; i < real.length; i++) other[i] = i & 1 ? -sine : sine;
  return sine !== 0;
}

export class ShiftOp extends UnaryOperation {
  constructor(params = {}) {
    super();
    this.params = {
      shift: validateDelay(params.shift === undefined ? 0 : params.shift),
    };
  }

  execute(input) {
    return this.executeInto(input, {
      real: new Float64Array(input.real.length),
      imag: new Float64Array(input.real.length),
    });
  }

  getEquation(inputVar = 'f') {
    return shiftEquation(inputVar, this.params.shift);
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    if (params.shift !== undefined) this.params.shift = validateDelay(params.shift);
  }

  clone() {
    return new ShiftOp(this.getParams());
  }

  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    const shift = validateDelay(this.params.shift);
    const dimension = input.real.length;
    // Separate the exact permutation from the Fourier phase. Even a large
    // authored offset then needs angles no greater than π/2.
    const whole = Math.round(shift);
    const fraction = shift - whole;
    const wrappedShift = dimension === 0 ? 0 : whole % dimension;
    let samples = input;
    let mixesChannels = false;
    if (fraction && dimension > 1) {
      if (this.fftWorkspace?.real.length !== dimension) {
        this.fftWorkspace = createInPlaceFFT1DWorkspace(dimension);
      }
      samples = this.fftWorkspace;
      mixesChannels = delayFraction(input, samples, fraction);
    }

    // Output index zero reads the input at -shift. The two channels wrap together.
    const start = wrappedShift > 0 ? dimension - wrappedShift : -wrappedShift;
    const length = dimension - start;
    copySpan(samples, start, output, 0, length);
    if (start) copySpan(samples, 0, output, length, start);

    const shiftSign = shift >= 0 ? '+' : '';
    output.name = `shift(${input.name || 'f'}, ${shiftSign}${shift})`;
    output.isRealOnly = !mixesChannels && input.isRealOnly;
    output.isImagOnly = !mixesChannels && input.isImagOnly === true;
    copySampleGrid(input, output);
    return output;
  }

  static getMetadata() {
    return {
      id: 'shift',
      name: 'Shift',
      symbol: 'f(t-\\tau)',
      description: 'Circular delay in samples with Fourier interpolation for fractional offsets.',
      category: 'Transform',
      docPath: '/operationdoc/shift.md',
      mathDefinition: shiftDefinition(),
      getMathDefinition: shiftDefinition,
      getComplexNote: ({ shift = 0 } = {}) => Number.isInteger(shift) ? null
        : 'With an even number of samples, the Nyquist frequency can give a real signal an imaginary part.',
      parameters: [
        {
          name: 'shift',
          displayName: 'Shift Amount',
          type: 'number',
          step: 1,
          default: 0,
          min: Number.MIN_SAFE_INTEGER,
          max: Number.MAX_SAFE_INTEGER,
          description: 'Positive delays, negative advances. Fractions use Fourier interpolation.',
        },
      ],
    };
  }
}
