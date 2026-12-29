// A sampled 2D impulse occupies one integer-coordinate pixel. Keep model,
// restored definitions and direct GPU uploads on the same parameter contract.
export function delta2DParameters(params = {}) {
  const result = {
    amplitude: params.amplitude ?? 1,
    centerX: params.centerX ?? 0,
    centerY: params.centerY ?? 0,
  };
  if (!Number.isFinite(result.amplitude)) {
    throw new RangeError('2D Delta amplitude must be finite.');
  }
  if (!Number.isSafeInteger(result.centerX) || !Number.isSafeInteger(result.centerY)) {
    throw new RangeError('2D Delta positions must be safe integer sample coordinates.');
  }
  return result;
}
