import { nextPow2 } from './fftHelpers.js';
import { WINDOW_TYPES } from '../operations/windowFunctions.js';

// Bound this synchronous development analysis before constructing arrays.
// Counts retained coefficient/magnitude slices and peak FFT/dechirp staging;
// it is an analysis-array budget, not a promise about total browser memory.
export const STFT_ARRAY_BUDGET_BYTES = 256 * 1024 * 1024;

export function validateSTFTParameters(real, imag, opts = {}, retainedSlices = 1) {
  const N = real?.length;
  if (!Number.isSafeInteger(N) || N < 1) throw new Error('STFT requires non-empty numerical samples');
  if (imag != null && imag.length !== N) throw new Error('Real and imaginary arrays must have the same length');
  if (!opts || typeof opts !== 'object') throw new Error('STFT options must be an object');
  const windowLength = opts.windowLength ?? 256;
  const hopSize = opts.hopSize ?? Math.max(1, Math.floor(windowLength / 4));
  const requestedFFT = opts.fftSize ?? windowLength;
  for (const [name, value] of Object.entries({ windowLength, hopSize, fftSize: requestedFFT })) {
    if (!Number.isSafeInteger(value) || value < 1) throw new Error(`${name} must be a positive integer`);
  }
  const window = opts.window ?? 'hann';
  if (!WINDOW_TYPES.includes(window)) throw new Error(`Unknown window type: ${window}`);
  const fftSize = nextPow2(Math.max(requestedFFT, windowLength));
  const frames = N <= windowLength ? 1 : Math.floor((N - windowLength) / hopSize) + 1;
  const estimatedBytes = 8 * ((3 * retainedSlices + 2) * frames * fftSize + 12 * fftSize + windowLength + 4 * N);
  if (!Number.isSafeInteger(estimatedBytes) || estimatedBytes > STFT_ARRAY_BUDGET_BYTES) {
    throw new Error('Time-frequency analysis exceeds the 256 MiB array budget; reduce input, window, overlap or chirp-rate count');
  }
  let peakReal = 0, peakImag = 0;
  for (let n = 0; n < N; n++) {
    if (!Number.isFinite(real[n]) || (imag != null && !Number.isFinite(imag[n]))) {
      throw new Error('STFT requires finite numerical samples');
    }
    peakReal = Math.max(peakReal, Math.abs(real[n]));
    if (imag) peakImag = Math.max(peakImag, Math.abs(imag[n]));
  }
  return { windowLength, hopSize, fftSize, frames, window, peakReal, peakImag };
}
