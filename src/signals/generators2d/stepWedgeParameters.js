export function stepWedgeParameters(params = {}) {
  const p = { amplitude: params.amplitude ?? 1, centerX: params.centerX ?? 0,
    centerY: params.centerY ?? 0, width: params.width ?? 128,
    height: params.height ?? 64, numSteps: params.numSteps ?? 11,
    rotation: params.rotation ?? 0 };
  if (!Object.values(p).every(Number.isFinite) || p.width <= 0 || p.height <= 0 ||
      !Number.isInteger(p.numSteps) || p.numSteps < 2 || p.numSteps > 256) {
    throw new RangeError('Step Wedge needs finite parameters, positive width/height, and 2–256 whole-number steps.');
  }
  return p;
}
