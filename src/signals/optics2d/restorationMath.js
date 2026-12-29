/** Scalar kernels shared by the active FFT path and retained shader adapters. */
export const RL_RATIO_FLOOR = 1e-12;
export const MAX_RL_ITERATIONS = 500;

export function regularizationError(K) {
  return Number.isFinite(K) && K >= 0 ? null : 'Wiener K must be finite and nonnegative';
}
export function iterationError(iterations) {
  return Number.isInteger(iterations) && iterations >= 1 && iterations <= MAX_RL_ITERATIONS
    ? null : `RL iterations must be a whole number from 1 to ${MAX_RL_ITERATIONS}`;
}

/** conj(H) G / (|H|²+K), with zero in an exactly unobservable K=0 bin.
 * Scaling the denominator avoids squaring large H or losing tiny H².
 * out can be reused in the spectral loop, avoiding per-bin allocations.
 */
export function wienerMultiply(gr, gi, hr, hi, K, out = {}) {
  const rootK = Math.sqrt(K), scale = Math.max(Math.abs(hr), Math.abs(hi), rootK);
  if (scale === 0) { out.re = 0; out.im = 0; return out; }
  const r = hr / scale, i = hi / scale, k = rootK / scale;
  const den = r * r + i * i + k * k;
  const gainR = (r / den) / scale, gainI = (i / den) / scale;
  out.re = gainR * gr + gainI * gi;
  out.im = gainR * gi - gainI * gr;
  return out;
}

/** The active RL caller first scales its observed image to peak one. This floor
 * is therefore relative to observed brightness, not an absolute light cutoff.
 */
export function rlRatio(observed, predicted, floor = RL_RATIO_FLOOR) {
  return observed === 0 ? 0 : observed / Math.max(predicted, floor);
}
