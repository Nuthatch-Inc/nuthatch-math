/** Finite-width sampled geometry; these are not unit-mass Dirac distributions. */
export function thinGeometryParameters(type, params = {}) {
  const p = { amplitude: params.amplitude ?? 1, centerX: params.centerX ?? 0,
    centerY: params.centerY ?? 0, rotation: params.rotation ?? 0,
    thickness: params.thickness ?? 1, smoothEdge: params.smoothEdge ?? true };
  if (type === 'corral') Object.assign(p, { width: params.width ?? 64, height: params.height ?? 48 });
  const positive = type === 'corral' ? ['width', 'height', 'thickness'] : ['thickness'];
  if (typeof p.smoothEdge !== 'boolean' || Object.entries(p).some(([key, value]) =>
    key !== 'smoothEdge' && !Number.isFinite(value)) || positive.some(key => p[key] <= 0)) {
    throw new RangeError('Thin geometry requires finite numbers, positive dimensions and thickness, and a boolean Smooth Edge.');
  }
  return p;
}

/** Validate the existing GPU path, without imposing Float32 limits on its Float64 model API. */
export function thinGeometryShaderParameters(type, params) {
  const p = thinGeometryParameters(type, params);
  if (Object.entries(p).some(([key, value]) => key !== 'smoothEdge' &&
    (!Number.isFinite(Math.fround(value)) || (value !== 0 && Math.fround(value) === 0)))) {
    throw new RangeError('Thin geometry parameters must be representable in the GPU Float32 range.');
  }
  return p;
}
