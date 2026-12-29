/** Parameter contract shared by the operation and its displayed configuration. */
export const TRANSFORM_DEFAULTS = Object.freeze({
  amplitude: 1, center: 0, width: 1, fillMode: 'zero', interpolation: 'linear',
});
export const TRANSFORM_INTERPOLATIONS = Object.freeze(['linear', 'nearest', 'cubic', 'lanczos8']);
export function transformParameters(params = {}, current = TRANSFORM_DEFAULTS) {
  const next = { ...current };
  for (const key of Object.keys(TRANSFORM_DEFAULTS)) if (params[key] !== undefined) next[key] = params[key];
  for (const key of ['amplitude', 'center', 'width']) {
    if (!Number.isFinite(next[key])) throw new RangeError(`Transform ${key} must be finite.`);
  }
  if (next.width < 0.01) throw new RangeError('Transform width must be at least 0.01.');
  if (!['zero', 'wrap', 'mirror', 'nearest'].includes(next.fillMode)) throw new RangeError('Invalid Transform fill mode.');
  if (!TRANSFORM_INTERPOLATIONS.includes(next.interpolation)) throw new RangeError('Invalid Transform interpolation.');
  return next;
}
