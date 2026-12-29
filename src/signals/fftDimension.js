import { sampleDomain1D } from '../grid.js';

export { isPow2, circularTransformLength, MAX_LINEAR_PRODUCT_INPUT, supportsFFT1D,
  validateFFTLength, FFT_SIZE_MESSAGE, FFTLengthError } from '../grid.js';

// Only locate the first bad sample after the transform's range check fails.
export function fftInputIssue(real, imag, zeroCentered, inverse = false) {
  const { min } = sampleDomain1D(real.length, zeroCentered);
  const name = inverse ? 'inverse FFT' : 'FFT';
  for (let i = 0; i < real.length; i++) {
    if (Number.isFinite(real[i]) && Number.isFinite(imag[i])) continue;
    const value = Number.isNaN(real[i]) || Number.isNaN(imag[i]) ? 'undefined' : 'infinite';
    return `The ${name} input at index ${min + i} is ${value}.`;
  }
  return null;
}

export class FFTInputError extends RangeError {
  constructor(real, imag, zeroCentered, inverse) {
    super(`${fftInputIssue(real, imag, zeroCentered, inverse)} Check the signal or operation that supplies this input.`);
    this.fftTopic = inverse ? 'ifft' : 'fft';
  }
}
