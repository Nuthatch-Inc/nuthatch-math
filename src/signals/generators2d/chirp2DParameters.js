export function chirp2DParameters(params = {}) {
  const result = { amplitude: params.amplitude ?? 1, centerX: params.centerX ?? 0,
    centerY: params.centerY ?? 0, chirpRateX: params.chirpRateX ?? .001,
    chirpRateY: params.chirpRateY ?? .001, rotation: params.rotation ?? 0 };
  for (const [key,value] of Object.entries(result)) {
    if (!Number.isFinite(value)) throw new RangeError(`2D chirp ${key} must be finite.`);
  }
  return result;
}
