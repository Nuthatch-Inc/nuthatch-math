// CYL's width is its diameter; CTRI's width is the source disk's diameter
// (and therefore the radius of its autocorrelation support).
export function circularApertureParameters(params = {}) {
  const result = {
    amplitude: params.amplitude ?? 1,
    centerX: params.centerX ?? 0,
    centerY: params.centerY ?? 0,
    width: params.width ?? 64,
  };
  for (const [key, value] of Object.entries(result)) {
    if (!Number.isFinite(value)) throw new RangeError(`Circular aperture ${key} must be finite.`);
  }
  if (result.width <= 0) throw new RangeError('Circular aperture width must be positive.');
  return result;
}
