import { isPow2 } from '../fftDimension.js';
/**
 * fftHelpers.js - Thin complex-FFT primitives for the time-frequency transforms.
 *
 * Wraps the project's computeFFT1D (FFT1D.js) with the plain, non-shifted DFT
 * convention these transforms expect:
 *
 *   forward:  X[k] = sum_n x[n] e^{-i 2pi k n / N}     (no normalization)
 *   inverse:  x[n] = (1/N) sum_k X[k] e^{+i 2pi k n / N}
 *
 * All inputs/outputs are real/imag Float64Array pairs. Time-frequency
 * transforms choose their own grid sizes, including radix-two frames.
 */

import {
  computeFFT1D,
  createInPlaceFFT1DWorkspace,
  NORMALIZE_NONE,
  NORMALIZE_N,
} from '../FFT1D.js';

/** Smallest power of two >= n (n >= 1). */
export function nextPow2(n) {
  if (!Number.isSafeInteger(n) || n < 1) throw new Error('FFT size must be a positive safe integer');
  const power = 2 ** Math.ceil(Math.log2(n));
  return power < n ? 2 * power : power;
}

export { isPow2 };

/**
 * Zero-pad (or copy) real/imag arrays to length `size`.
 * @returns {{ real: Float64Array, imag: Float64Array }}
 */
export function zeroPad(real, imag, size) {
  const r = new Float64Array(size);
  const i = new Float64Array(size);
  const n = Math.min(size, real.length);
  for (let k = 0; k < n; k++) {
    r[k] = real[k];
    i[k] = imag ? imag[k] : 0;
  }
  return { real: r, imag: i };
}

/**
 * Forward DFT (no fftshift, no normalization).
 * @param {Float64Array} real
 * @param {Float64Array} [imag]
 * @param {object} [workspace] Optional storage. Its next use overwrites the returned channels.
 * @returns {{ real: Float64Array, imag: Float64Array }}
 */
export function fft(real, imag, workspace = undefined) {
  const im = imag ?? new Float64Array(real.length);
  return computeFFT1D(real, im, false, false, NORMALIZE_NONE, workspace);
}

// One surface owns its workspace. Each row is overwritten in place, so
// consumers must copy the completed values before filling the next row.
export function createRowFFT(length) {
  const workspace = createInPlaceFFT1DWorkspace(length);
  const { real, imag } = workspace;
  return { real, imag, transform: () => fft(real, imag, workspace) };
}

/**
 * Inverse DFT (no fftshift, normalized by 1/N).
 * @returns {{ real: Float64Array, imag: Float64Array }}
 */
export function ifft(real, imag) {
  const im = imag ?? new Float64Array(real.length);
  return computeFFT1D(real, im, false, true, NORMALIZE_N);
}

/**
 * Analytic signal of a real input via the FFT method: zero the negative
 * frequencies and double the positive ones (DC and Nyquist unchanged). The
 * result z satisfies Re(z) = x and has only non-negative frequency content,
 * which removes negative-frequency images in the Wigner / ambiguity transforms.
 * Cross-terms between distinct positive-frequency components remain.
 *
 * @param {Float64Array|number[]} real - Real signal (length must be a power of two).
 * @returns {{ real: Float64Array, imag: Float64Array }}
 */
export function analyticSignal(real) {
  const N = real.length;
  if (!isPow2(N)) {
    throw new Error(`analyticSignal length must be a power of two, got ${N}`);
  }
  const spec = fft(real, new Float64Array(N));
  const half = N >> 1;
  const hr = new Float64Array(N);
  const hi = new Float64Array(N);
  for (let k = 0; k < N; k++) {
    let gain;
    if (k === 0 || k === half) gain = 1; // DC and Nyquist
    else if (k < half) gain = 2; // positive frequencies
    else gain = 0; // negative frequencies
    hr[k] = spec.real[k] * gain;
    hi[k] = spec.imag[k] * gain;
  }
  // Inverse, normalized by 1/N to undo the unnormalized forward transform.
  return ifft(hr, hi);
}
