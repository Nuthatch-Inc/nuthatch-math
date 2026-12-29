export function validateBesselParameters(params) {
  for (const name of ['amplitude', 'center', 'width']) {
    if (!Number.isFinite(params[name])) throw new RangeError(`Bessel ${name} must be finite.`);
  }
  if (params.width === 0) throw new RangeError('Bessel width must be nonzero.');
  if (!Number.isFinite(params.exponent) || !Number.isInteger(2 * params.exponent) || params.exponent < 0 || params.exponent > 100) {
    throw new RangeError('Bessel order must be an integer or half-integer from 0 to 100.');
  }
  if (params.argument !== 'signed' && params.argument !== 'radial') {
    throw new RangeError('Bessel argument must be signed or radial.');
  }
  return params;
}

export function besselParameters(params = {}) {
  return validateBesselParameters({
    amplitude: params.amplitude ?? 1,
    center: params.center ?? 0,
    width: params.width ?? 32,
    exponent: params.exponent ?? 0,
    argument: params.argument ?? 'signed',
  });
}
