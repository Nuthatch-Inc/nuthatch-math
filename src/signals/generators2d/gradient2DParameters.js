/** Physical parameters shared by the native ramp model and GPU upload. */
export function gradient2DParameters(params = {}) {
  const result = {
    minAmplitude: params.minAmplitude ?? 0,
    maxAmplitude: params.maxAmplitude ?? 1,
    centerX: params.centerX ?? 0,
    centerY: params.centerY ?? 0,
    width: params.width ?? 64,
    rotation: params.rotation ?? 0,
  };
  if (!Object.values(result).every(Number.isFinite) || result.width <= 0) {
    throw new RangeError('Gradient parameters must be finite, with a positive transition width.');
  }
  // Endpoint names describe the negative/positive side, not numeric ordering.
  return result;
}
