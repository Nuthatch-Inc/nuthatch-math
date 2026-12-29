// Signal 1D fits that preserve the sampled duration N / Fs. Endpoint fits
// instead use N - 1 intervals. Keep this module free of numerical backends
// so callers such as the import dialog can describe the grid before applying.
export const MAX_RATE_FIT_SAMPLES = 4096;

export function supportsRateFit(count) {
  return Number.isInteger(count) && count >= 1 && count <= MAX_RATE_FIT_SAMPLES;
}

export function usesRateFit(params) {
  return (params?.fitToDimension ?? true) === true &&
    (params?.interpolation === 'fourier' || params?.interpolation === 'polyphase');
}

export function rateFitError(method) {
  const name = method === 'fourier' ? 'Fourier' : 'Polyphase';
  return `${name} fit uses up to ${MAX_RATE_FIT_SAMPLES} samples per channel and ${MAX_RATE_FIT_SAMPLES} output samples. Choose another method or reduce the sample count.`;
}

export function fittedSampleRate(rate, count, length) {
  if (!(rate > 0) || !Number.isFinite(rate) || !supportsRateFit(count) || !supportsRateFit(length)) return;
  if (count === length) return rate;
  const product = rate * length;
  const fitted = Number.isFinite(product) ? product / count : rate * (length / count);
  if (fitted > 0 && Number.isFinite(fitted)) return fitted;
}

// P/Q in lowest terms. The symmetric lowpass lives on the intermediate
// grid at P times the input rate. Its half length is the causal delay.
export function polyphasePlan(count, length) {
  if (!supportsRateFit(count) || !supportsRateFit(length)) throw new RangeError(rateFitError('polyphase'));
  let a = count, b = length;
  while (b) [a, b] = [b, a % b];
  const up = length / a, down = count / a;
  const factor = Math.max(up, down);
  const delay = factor === 1 ? 0 : 10 * factor;
  return { up, down, factor, delay, taps: 2 * delay + 1 };
}
