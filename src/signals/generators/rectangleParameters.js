// Rectangle stores a positive half-width h; Easton's scale b has |b|=2h.
// Share validation/defaults with the polar shader's uniform boundary.
export function rectangleParameters(params = {}) {
  const result = {
    amplitude: params.amplitude ?? 1,
    center: params.center ?? 0,
    width: params.width ?? 32,
  };
  if (!Number.isFinite(result.amplitude) || !Number.isFinite(result.center)) {
    throw new RangeError('Rectangle amplitude and center must be finite numbers.');
  }
  if (!Number.isFinite(result.width) || result.width <= 0) {
    throw new RangeError('Rectangle half-width must be finite and positive.');
  }
  return result;
}
