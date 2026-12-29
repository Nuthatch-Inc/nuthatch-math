// Counts refer to wedges for Siemens Star and complete cycles for Spoke Target.
export function radialTargetParameters(type, params = {}, dims) {
  const p = { spokeCount: params.spokeCount ?? 36, contrast: params.contrast ?? 1,
    centerX: params.centerX ?? 0, centerY: params.centerY ?? 0 };
  const hard = type === 'siemens-star';
  if (!['siemens-star', 'spoke-target'].includes(type)) throw new RangeError('Unknown radial target.');
  if (!Number.isInteger(p.spokeCount) || p.spokeCount < (hard ? 2 : 1) || p.spokeCount > 512 || (hard && p.spokeCount % 2 !== 0)) {
    throw new RangeError(hard ? 'Siemens Star requires an even wedge count from 2 to 512.' : 'Spoke Target requires an integer cycle count from 1 to 512.');
  }
  if (![p.contrast, p.centerX, p.centerY].every(Number.isFinite) || Math.abs(p.contrast) > 1) {
    throw new RangeError('Radial targets require finite centers and contrast in [-1, 1].');
  }
  const diameter = params.diameter ?? (dims ? Math.min(dims.dimX, dims.dimY) : undefined);
  if (diameter !== undefined) {
    if (!Number.isFinite(diameter) || diameter <= 0) throw new RangeError('Radial target diameter must be finite and positive.');
    p.diameter = diameter;
  }
  return p;
}

export function radialTargetShaderParameters(type, params = {}, dims = { dimX: 64, dimY: 64 }) {
  const p = radialTargetParameters(type, params, dims);
  if (Object.values(p).some(v => !Number.isFinite(Math.fround(v)) || (v !== 0 && Math.fround(v) === 0)) || Math.fround(p.diameter / 2) === 0) {
    throw new RangeError('Radial target parameters must be representable in GPU Float32.');
  }
  return p;
}
