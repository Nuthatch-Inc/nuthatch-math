import { composeAffineMatrix2D, affineMatrixError } from '../signals/affineCoordinates2D.js';
const defaults = Object.freeze({
  tx: 0, ty: 0, scaleX: 1, scaleY: 1, shearX: 0, shearY: 0, rotation: 0, amplitude: 1,
});
const numericKeys = Object.keys(defaults);

// The simultaneous shear matrix is [[1, shearX], [shearY, 1]]. It must be
// invertible for inverse-coordinate resampling. Do not silently replace it with
// two sequential shears, which define a different geometric transformation.
export function getAffineParameterError(params = {}) {
  for (const key of numericKeys) {
    if (!Number.isFinite(params[key] === undefined ? defaults[key] : params[key])) {
      return `Affine ${key} must be finite.`;
    }
  }
  const scaleX = params.scaleX ?? 1, scaleY = params.scaleY ?? 1;
  const shearProduct = (params.shearX ?? 0) * (params.shearY ?? 0);
  if (scaleX === 0 || scaleY === 0 || shearProduct === 1) {
    return 'Affine transform must be invertible: scales must be nonzero and Shear X × Shear Y must not equal 1.';
  }
  if (!Number.isFinite(shearProduct)) return 'Affine shear product exceeds the supported numeric range.';
  if (params.interpolation !== undefined && params.interpolation !== 'linear' && params.interpolation !== 'cubic') {
    return 'Affine interpolation must be linear or cubic.';
  }
  const resolved = { ...defaults };
  for (const key of numericKeys) if (params[key] !== undefined) resolved[key] = params[key];
  return affineMatrixError(composeAffineMatrix2D(resolved));
}
