/**
 * wignerVille.js - Discrete Wigner-Ville distribution.
 *
 * A quadratic time-frequency representation. Its default has no window.
 * For each time n it Fourier-transforms the instantaneous autocorrelation
 * r_n[tau] = z[n+tau] z*[n-tau] over the lag tau:
 *
 *   W[n, k] = sum_tau z[n+tau] z*[n-tau] e^{-i 2pi tau k / N}
 *
 * Bin k represents k/(2N) cycles/sample (periodic modulo 1/2), since the
 * two samples are separated by 2*tau. Out-of-range samples are zero.
 * Analytic conversion removes real-signal negative-frequency images, but
 * not interference between multiple positive-frequency components.
 * With or without a lag window the sum over k is N*|z[n]|².
 * A time average applies the same centered mean to this marginal.
 */

import { createRowFFT } from './fftHelpers.js';
import { wignerSmoothing } from './wignerSmoothing.js';
import { prepareQuadraticInput } from './quadraticInput.js';
import { complexSquaredMagnitude } from '../complexRepresentations.js';

/**
 * @param {Float64Array|number[]} real - Real part of the signal (length = power of two).
 * @param {Float64Array|number[]} [imag] - Imaginary part. If omitted, the analytic
 *   signal of `real` is used.
 * @param {Object} [opts]
 * @param {boolean} [opts.useAnalytic] - Force/forbid analytic-signal conversion.
 *   Defaults to true when the input is real, false when complex.
 * @param {'wdf'|'pwvd'|'spwvd'} [opts.variant='wdf'] raw, lag windowed, or lag windowed and time averaged
 * @param {'hann'|'rect'} [opts.lagWindow='hann'] taper on sample pairs
 * @param {number} [opts.lagRadius=8] retain pairs at offsets −L..L from their midpoint
 * @param {number} [opts.timeRadius=2] average rows at offsets −T..T with zeros outside the record
 * @returns {{ data: Float64Array, times: number, freqs: number }} Row-major
 *   (times x freqs) real distribution.
 */
export function computeWignerVille(real, imag, opts = {}) {
  const { real: zr, imag: zi, powerScale } = prepareQuadraticInput(real, imag, opts, 'Wigner-Ville');
  const N = zr.length;
  const { lagWindow, lagRadius, timeRadius = 0 } = wignerSmoothing(opts);

  const data = new Float64Array(N * N);
  const { real: kernR, imag: kernI, transform } = createRowFFT(N);
  const half = N >> 1;
  const stop = Math.min(half, (lagRadius ?? half) + 1);
  // Take the interior of an odd Hann window. The first discarded pair
  // would have zero weight. Its center always has weight one.
  const weights = lagWindow === 'hann'
    ? Float64Array.from({ length: stop }, (_, r) => Math.cos(Math.PI * r / (2 * (lagRadius + 1))) ** 2)
    : null;
  const scale = timeRadius ? 1 : powerScale;
  let needsHeadroom = false;

  for (let n = 0; n < N; n++) {
    kernR.fill(0);
    kernI.fill(0);
    // tau = 0
    kernR[0] = complexSquaredMagnitude(zr[n], zi[n]);
    kernI[0] = 0;
    // Outside the record the lag products are zero. Each retained
    // product and its conjugate receive the same real weight.
    const limit = Math.min(stop, n + 1, N - n);
    for (let tau = 1; tau < limit; tau++) {
      const a = n + tau, b = n - tau;
      const weight = weights ? weights[tau] : 1;
      const pr = (zr[a] * zr[b] + zi[a] * zi[b]) * weight;
      const pi = (zi[a] * zr[b] - zr[a] * zi[b]) * weight;
      kernR[tau] = kernR[N - tau] = pr;
      kernI[tau] = pi;
      kernI[N - tau] = -pi;
    }
    const spec = transform();
    const base = n * N;
    for (let k = 0; k < N; k++) {
      const value = spec.real[k] * scale;
      if (timeRadius && Math.abs(value) > 2 ** 1010) needsHeadroom = true;
      if (!Number.isFinite(value)) throw new RangeError('Wigner-Ville exceeds the numerical range. Reduce the input amplitude.');
      data[base + k] = value; // The Hermitian kernel has a real spectrum.
    }
  }

  if (timeRadius) {
    // Defer restoring tiny values until after averaging to avoid double rounding.
    smoothTime(data, N, timeRadius, needsHeadroom ? 2 ** -14 : 1, powerScale);
  }
  return { data, times: N, freqs: N };
}

// Knuth's TwoSum residual without a magnitude comparison in the inner
// loop. The headroom reserved above bounds all the intermediate sums.
function residualOfSum(a, b, sum) {
  const y = sum - a;
  return (a - (sum - y)) + (b - y);
}

// A window of W rows spans at most two W-row blocks. Save the prefixes
// and combine them with suffixes on a backwards pass. Keep both low
// parts until the signed contributions from the two blocks meet.
function smoothTime(data, size, radius, scale, restore) {
  const width = 2 * radius + 1;
  // Process adjacent frequencies together. Supported sizes are powers
  // of two, so the last group is always full. Prefix slot zero is empty.
  const bins = Math.min(16, size);
  const prefix = new Float64Array((size + 1) * bins), low = new Float64Array(prefix.length);
  const suffix = new Float64Array(bins), error = new Float64Array(bins);
  for (let col = 0; col < size; col += bins) {
    for (let row = 0; row < size; row++) {
      const prev = row % width ? row * bins : 0;
      const next = (row + 1) * bins, from = row * size + col;
      for (let k = 0; k < bins; k++) {
        const a = prefix[prev + k], b = data[from + k] * scale, sum = a + b;
        prefix[next + k] = sum;
        low[next + k] = low[prev + k] + residualOfSum(a, b, sum);
      }
    }
    // Each write is above the unread rows. The first windows only use
    // a prefix. Keep the fixed divisor at both edges (zero extension).
    let end = size;
    for (let lo = size - 1; lo >= 0; lo--) {
      if (lo === size - 1 || (lo + 1) % width === 0) {
        suffix.fill(0);
        error.fill(0);
        end = lo + 1;
      }
      const row = lo + radius, from = lo * size + col;
      const hi = Math.min(row + radius, size - 1);
      const head = hi >= end ? (hi + 1) * bins : 0;
      for (let k = 0; k < bins; k++) {
        const a = suffix[k], b = data[from + k] * scale, sum = a + b;
        suffix[k] = sum;
        error[k] += residualOfSum(a, b, sum);
        if (row >= size) continue;
        const left = prefix[head + k], total = left + sum;
        const correction = low[head + k] + error[k] + residualOfSum(left, sum, total);
        data[row * size + col + k] = ((total + correction) / width) / scale * restore;
      }
    }
    for (let row = 0; row < Math.min(radius, size); row++) {
      const head = Math.min(row + radius + 1, size) * bins;
      for (let k = 0; k < bins; k++) {
        data[row * size + col + k] = ((prefix[head + k] + low[head + k]) / width) / scale * restore;
      }
    }
  }
}
