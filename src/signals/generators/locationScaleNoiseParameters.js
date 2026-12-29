// Standard deviation and half-width are nonnegative distribution parameters.
// Zero is the degenerate constant distribution, not a negative-scale fallback.
export function locationScaleNoiseParameters(params = {}, location = 'center', scale = 'width') {
  const result = {
    [location]: params[location] ?? 0,
    [scale]: params[scale] ?? 1,
    seed: params.seed ?? 1,
  };
  return validateNoiseParameters(result, scale);
}

export function scaleNoiseParameters(params = {}, scale = 'center') {
  return validateNoiseParameters({ [scale]: params[scale] ?? 1, seed: params.seed ?? 1 }, scale);
}

function validateNoiseParameters(result, scale) {
  for (const key of Object.keys(result)) {
    if (!Number.isFinite(result[key])) throw new RangeError(`Noise ${key} must be finite.`);
  }
  if (result[scale] < 0) throw new RangeError(`Noise ${scale} must be nonnegative.`);
  return result;
}

export function saltPepperNoiseParameters(params = {}) {
  const result = { ...locationScaleNoiseParameters(params), fraction: params.fraction ?? .05 };
  if (!Number.isFinite(result.fraction) || result.fraction < 0 || result.fraction > 1) {
    throw new RangeError('Noise fraction must be finite and in [0, 1].');
  }
  return result;
}

export function randomPhase2DParameters(params = {}) {
  return locationScaleNoiseParameters({ ...params,
    offset: params.offset ?? -Math.PI, amplitude: params.amplitude ?? 2 * Math.PI,
  }, 'offset', 'amplitude');
}
