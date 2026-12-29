export function wrapSectorAngle(angle) {
  // Preserve already-reduced angles exactly, especially cardinal boundaries.
  let result = angle % (2 * Math.PI);
  if (result > Math.PI) result -= 2 * Math.PI;
  if (result < -Math.PI) result += 2 * Math.PI;
  return result;
}

export function sectorParameters(params = {}) {
  const p = { amplitude: params.amplitude ?? 1, centerX: params.centerX ?? 0,
    centerY: params.centerY ?? 0, width: params.width ?? 64,
    centerAngle: params.centerAngle ?? 0, angularWidth: params.angularWidth ?? Math.PI / 2 };
  if (Object.values(p).some(v => !Number.isFinite(v)) || p.width <= 0 || p.angularWidth <= 0 || p.angularWidth > 2 * Math.PI) {
    throw new RangeError('Sector requires finite parameters, positive diameter, and angular width in (0, 2π].');
  }
  return p;
}

export function sectorShaderParameters(params = {}, prepared = false) {
  const p = sectorParameters(prepared ? { ...params,
    width: params.radius == null ? undefined : 2 * params.radius,
    angularWidth: params.halfAngularWidth == null ? undefined : 2 * params.halfAngularWidth,
  } : params);
  const shader = { amplitude: p.amplitude, centerX: p.centerX, centerY: p.centerY,
    radius: p.width / 2, centerAngle: wrapSectorAngle(p.centerAngle), halfAngularWidth: p.angularWidth / 2 };
  if (Object.values(shader).some(v => !Number.isFinite(Math.fround(v)) || (v !== 0 && Math.fround(v) === 0)) || shader.radius === 0 || shader.halfAngularWidth === 0) {
    throw new RangeError('Sector parameters must be representable in the GPU Float32 range.');
  }
  return shader;
}
