// Pi-normalized Gaussian/generalized Gaussian. The UI offers positive widths;
// signed model scales are equivalent because the normalized coordinate is absolute.
export function gaussianParameters(params = {}) {
  const result = {
    amplitude: params.amplitude ?? 1,
    center: params.center ?? 0,
    width: params.width ?? 16,
    exponent: params.exponent ?? 2,
  };
  if (!Object.values(result).every(Number.isFinite) || result.width === 0
      || result.exponent < 1 || result.exponent > 1000) {
    throw new RangeError('Gaussian parameters must be finite numbers, with nonzero width and exponent from 1 to 1000.');
  }
  return result;
}
