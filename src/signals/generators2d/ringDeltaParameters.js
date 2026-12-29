/** Finite sampled annulus, without circumference or thickness normalization. */
export function ringDeltaParameters(params = {}, gpu = false) {
  const p = { amplitude: params.amplitude ?? 1, centerX: params.centerX ?? 0,
    centerY: params.centerY ?? 0, radius: params.radius ?? 32,
    thickness: params.thickness ?? 1, smoothEdge: params.smoothEdge ?? true };
  if (typeof p.smoothEdge !== 'boolean' || Object.entries(p).some(([key, value]) =>
    key !== 'smoothEdge' && !Number.isFinite(value)) || p.radius <= 0 || p.thickness <= 0) {
    throw new RangeError('Ring Delta requires finite parameters, positive radius and thickness, and a boolean Smooth Edge.');
  }
  if (gpu && Object.entries(p).some(([key, value]) => key !== 'smoothEdge' &&
    (!Number.isFinite(Math.fround(value)) || (value !== 0 && Math.fround(value) === 0)))) {
    throw new RangeError('Ring Delta parameters must be representable in the GPU Float32 range.');
  }
  return p;
}
