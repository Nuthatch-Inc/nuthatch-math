// This family models decay on the right of the transition. Negative widths
// would produce unbounded growth; zero has no defined scaled exponential.
export function stepExponentialParameters(params = {}) {
  const result = {
    amplitude: params.amplitude ?? 1,
    center: params.center ?? 0,
    width: params.width ?? 1,
  };
  if (!Number.isFinite(result.amplitude) || !Number.isFinite(result.center)) {
    throw new RangeError('Step Exponential amplitude and center must be finite numbers.');
  }
  if (!Number.isFinite(result.width) || result.width <= 0) {
    throw new RangeError('Step Exponential decay length must be finite and positive.');
  }
  return result;
}
