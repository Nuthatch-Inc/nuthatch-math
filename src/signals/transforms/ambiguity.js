/**
 * ambiguity.js - Narrowband (symmetric) ambiguity function.
 *
 * The 2D Fourier dual of the Wigner-Ville distribution. Where the WVD transforms
 * the instantaneous autocorrelation over lag tau at fixed time, the ambiguity
 * function transforms it over time n at fixed lag, producing a correlation
 * surface in half-lag (tau) and Doppler (nu). Delay is 2*tau samples:
 *
 *   A[tau, nu] = sum_n z[n+tau] z*[n-tau] e^{-i 2pi nu n / N}
 *
 * |A| peaks at the origin (tau = nu = 0) where it equals the signal energy, and
 * its spread describes the signal's delay-Doppler resolution (the radar
 * ambiguity diagram).
 */

import { createRowFFT } from './fftHelpers.js';
import { prepareQuadraticInput } from './quadraticInput.js';
import { complexSquaredMagnitude } from '../complexRepresentations.js';

/**
 * @param {Float64Array|number[]} real - Real part of the signal (length = power of two).
 * @param {Float64Array|number[]} [imag] - Imaginary part. If omitted, the analytic
 *   signal of `real` is used.
 * @param {Object} [opts]
 * @param {boolean} [opts.useAnalytic] - Enable/disable analytic conversion of real input. Complex input must disable it.
 * @returns {{
 *   real: Float64Array, imag: Float64Array, magnitude: Float64Array,
 *   lags: number, dopplers: number
 * }} Row-major (lags x dopplers) complex surface. Lag index tau runs 0..N-1
 *   (with N-tau the negative lags); Doppler index nu runs 0..N-1.
 */
export function computeAmbiguity(real, imag, opts = {}) {
  const { real: zr, imag: zi, powerScale } = prepareQuadraticInput(real, imag, opts, 'Ambiguity');
  const N = zr.length;

  const outReal = new Float64Array(N * N);
  const outImag = new Float64Array(N * N);
  const magnitude = new Float64Array(N * N);

  // K[-lag,n] is the conjugate of K[lag,n]. Transforming over n gives
  // A[-lag,k] = conj(A[lag,-k]). At lag N/2 there is no overlap, so
  // that row of an even-length surface stays zero.
  const { real: rowR, imag: rowI, transform } = createRowFFT(N);
  const nonnegativeLags = Math.ceil(N / 2);

  for (let lag = 0; lag < nonnegativeLags; lag++) {
    rowR.fill(0);
    rowI.fill(0);
    if (lag === 0) {
      for (let n = 0; n < N; n++) rowR[n] = complexSquaredMagnitude(zr[n], zi[n]);
    } else {
      for (let n = lag; n < N - lag; n++) {
        const a = n + lag, b = n - lag;
        // z[n+lag] * conj(z[n-lag])
        rowR[n] = zr[a] * zr[b] + zi[a] * zi[b];
        rowI[n] = zi[a] * zr[b] - zr[a] * zi[b];
      }
    }
    const spec = transform();
    const base = lag * N, opposite = (N - lag) * N;
    for (let nu = 0; nu < N; nu++) {
      const re = spec.real[nu] * powerScale;
      const im = spec.imag[nu] * powerScale;
      const mag = Math.hypot(re, im);
      if (!Number.isFinite(mag)) throw new RangeError('Ambiguity exceeds the numerical range. Reduce the input amplitude.');
      outReal[base + nu] = re;
      outImag[base + nu] = im;
      magnitude[base + nu] = mag;
      if (lag !== 0) {
        const index = opposite + (nu === 0 ? 0 : N - nu);
        outReal[index] = re;
        // Keep exact real values on the same side of the phase seam.
        outImag[index] = im === 0 ? 0 : -im;
        magnitude[index] = mag;
      }
    }
  }

  return { real: outReal, imag: outImag, magnitude, lags: N, dopplers: N };
}
