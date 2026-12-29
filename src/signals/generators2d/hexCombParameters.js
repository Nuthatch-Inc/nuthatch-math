import { thinGeometryParameters, thinGeometryShaderParameters } from './thinGeometryParameters.js';

export function hexCombParameters(params = {}, gpu = false) {
  const base = gpu ? thinGeometryShaderParameters('line-delta', params) : thinGeometryParameters('line-delta', params);
  const spacing = params.spacing ?? 16;
  if (!Number.isFinite(spacing) || spacing <= 0 ||
    (gpu && (!Number.isFinite(Math.fround(spacing)) || Math.fround(spacing) === 0))) {
    throw new RangeError('Hex Comb spacing must be positive, finite and representable in the selected backend.');
  }
  return { ...base, spacing };
}
