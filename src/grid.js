export { rotationDirection, sampledRotation } from './rotationDirection.js';
export { sampleDomain1D, generateIndices, generateFloat64Indices, fillSampleIndices } from './sampleDomain1D.js';
export { circularShiftPlane2D } from './circularShift2D.js';

// A one-sample DFT is the identity and is supported by the 1D kernel.
export function isPow2(n) {
  if (!Number.isSafeInteger(n) || n < 1) return false;
  return n <= 0x7fffffff ? (n & (n - 1)) === 0 : 2 ** Math.floor(Math.log2(n)) === n;
}

// A radix-two axis already has the desired period. Otherwise the FFT must
// fit the full linear product before it can be folded back to that period.
export function circularTransformLength(n) {
  if (!Number.isSafeInteger(n) || n < 1) throw new FFTLengthError(n);
  return isPow2(n) ? n : 2 ** Math.ceil(Math.log2(2 * n - 1));
}

// A linear product of two N-sample records needs 2N − 1 bins before
// rounding up to a power of two. Limit expanded workspaces to 2^20.
export const MAX_LINEAR_PRODUCT_INPUT = 2 ** 19;

export function supportsFFT1D(n) {
  return Number.isSafeInteger(n) && n >= 1 && (n <= MAX_LINEAR_PRODUCT_INPUT || isPow2(n));
}

export function validateFFTLength(n) {
  if (!supportsFFT1D(n)) throw new FFTLengthError(n);
}

export const FFT_SIZE_MESSAGE = 'Use at most 524,288 samples or a power-of-two length.';

export class FFTLengthError extends RangeError {
  constructor(length) {
    super(Number.isSafeInteger(length) && length > 0
      ? FFT_SIZE_MESSAGE : 'FFT length must be a positive integer.');
  }
}
