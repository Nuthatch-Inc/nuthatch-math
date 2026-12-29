/**
 * windowFunctions.js - Tapering windows for time-frequency analysis
 *
 * Pure math, no app dependencies. Shared by the STFT/spectrogram, chirplet,
 * and future wavelet transforms. Each window is a length-N real Float64Array
 * sampled symmetrically over n = 0 .. N-1.
 */

export const WINDOW_TYPES = ['rect', 'hann', 'hamming', 'blackman', 'gaussian'];

/**
 * Generate a tapering window.
 *
 * @param {string} type - One of WINDOW_TYPES.
 * @param {number} N - Window length (>= 1).
 * @param {Object} [opts]
 * @param {number} [opts.sigma=0.4] - Gaussian std-dev as a fraction of (N-1)/2.
 * @returns {Float64Array} Window samples, length N.
 */
export function makeWindow(type, N, opts = {}) {
  if (!WINDOW_TYPES.includes(type)) throw new Error(`Unknown window type: ${type}`);
  if (!Number.isInteger(N) || N < 1) {
    throw new Error(`Window length must be a positive integer, got ${N}`);
  }
  if (type === 'gaussian' && (!Number.isFinite(opts.sigma ?? 0.4) || (opts.sigma ?? 0.4) <= 0)) {
    throw new Error('Gaussian window sigma must be finite and positive');
  }
  const w = new Float64Array(N);
  if (N === 1) {
    w[0] = 1;
    return w;
  }

  const M = N - 1; // denominator for symmetric windows
  switch (type) {
    case 'rect': {
      w.fill(1);
      break;
    }
    case 'hann': {
      for (let n = 0; n < N; n++) {
        w[n] = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / M);
      }
      break;
    }
    case 'hamming': {
      for (let n = 0; n < N; n++) {
        w[n] = 0.54 - 0.46 * Math.cos((2 * Math.PI * n) / M);
      }
      break;
    }
    case 'blackman': {
      for (let n = 0; n < N; n++) {
        w[n] =
          0.42 -
          0.5 * Math.cos((2 * Math.PI * n) / M) +
          0.08 * Math.cos((4 * Math.PI * n) / M);
      }
      break;
    }
    case 'gaussian': {
      const sigma = opts.sigma ?? 0.4;
      const half = M / 2;
      for (let n = 0; n < N; n++) {
        const x = (n - half) / (sigma * half);
        w[n] = Math.exp(-0.5 * x * x);
      }
      break;
    }
    default:
      throw new Error(`Unknown window type: ${type}`);
  }
  return w;
}

/**
 * Coherent gain of a window: sum(w) / N. Used to normalize amplitude so a
 * unit-amplitude tone reads back at unit amplitude after windowed analysis.
 *
 * @param {Float64Array} w
 * @returns {number}
 */
export function windowCoherentGain(w) {
  let s = 0;
  for (let i = 0; i < w.length; i++) s += w[i];
  return s / w.length;
}
