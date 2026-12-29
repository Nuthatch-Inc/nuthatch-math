import { FILTER_SHAPE_OPTIONS } from './filterShapes.js';

/** One accepted parameter domain for the 1D and radial 2D filter operators. */
export function filterParameters(kind, patch = {}, current) {
  const next = { ...(current ?? (kind === 'bandpass'
    ? { lowCutoff: 0.1, highCutoff: 0.4, shape: 'rectangular', rolloff: 0.03, order: 2 }
    : { cutoff: 0.25, shape: 'rectangular', rolloff: 0.03, order: 2 })) };
  for (const key of Object.keys(next)) if (patch[key] !== undefined) next[key] = patch[key];
  const bounds = kind === 'bandpass' ? [['lowCutoff', 0, .5], ['highCutoff', 0, .5]] : [['cutoff', 0, .5]];
  bounds.push(['rolloff', .005, .25], ['order', 1, 10]);
  for (const [key, min, max] of bounds) {
    if (!Number.isFinite(next[key]) || next[key] < min || next[key] > max) {
      throw new RangeError(`Filter ${key} must be a finite number from ${min} to ${max}.`);
    }
  }
  if (!FILTER_SHAPE_OPTIONS.includes(next.shape)) throw new RangeError('Unknown filter shape.');
  if (kind === 'bandpass' && next.lowCutoff > next.highCutoff) {
    throw new RangeError('Low cutoff must not exceed high cutoff.');
  }
  return next;
}

export function filterParameterError(kind, params) {
  try { filterParameters(kind, params); return null; }
  catch (error) { return error.message; }
}
