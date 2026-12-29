import { sampledRotation } from '../grid.js';

// Affine transforms pivot around the central screen sample, independent of
// indexing labels. Convert that sample once to framebuffer row coordinates.
export function affineFramebufferPivot2D(cols, rows) {
  if (cols <= 0 || rows <= 0) return { cx: 0, cy: 0 };
  return { cx: Math.floor(cols / 2), cy: rows - 1 - Math.floor(rows / 2) };
}

export function affineHandlePivot2D(cols, rows, centered) {
  return centered ? { cx: 0, cy: 0 } : affineFramebufferPivot2D(cols, rows);
}

/** Forward map in framebuffer coordinates: center + R·Sh·S·(point-center) + t. */
export function composeAffineMatrix2D({
  tx = 0, ty = 0, scaleX = 1, scaleY = 1, shearX = 0, shearY = 0, rotation = 0,
}, cols = 0, rows = 0) {
  // The bridge supplies framebuffer-order rows, whose positive direction is up.
  // A small residue in cos(π/2) gives an unrelated sample nonzero weight,
  // which matters even for a perfect quarter turn next to an infinity.
  // Reduce only exact multiples. Nearby angles retain their own weights.
  const [cos, sin] = rotation % (Math.PI / 4) === 0
    ? sampledRotation(rotation, 2 * Math.PI)
    : [Math.cos(rotation), Math.sin(rotation)];

  // Linear part: L = R · Sh · S
  // Sh·S = [[1, shx], [shy, 1]] × [[sx, 0], [0, sy]] = [[sx, shx·sy], [shy·sx, sy]]
  const m00 = scaleX;
  const m01 = shearX * scaleY;
  const m10 = shearY * scaleX;
  const m11 = scaleY;

  // R · (Sh·S)
  const a = cos * m00 - sin * m10;
  const b = cos * m01 - sin * m11;
  const c = sin * m00 + cos * m10;
  const d = sin * m01 + cos * m11;

  // Translation to rotate/scale/shear around the signal origin in the
  // GPU-order readback buffer.
  // t = center - L * center + user_translation
  const { cx, cy } = affineFramebufferPivot2D(cols, rows);
  const finalTx = cx - (a * cx + b * cy) + tx;
  const finalTy = cy - (c * cx + d * cy) + ty;

  return [a, b, finalTx, c, d, finalTy];
}

/** The WebAssembly sampler inverts the forward matrix in Float64.
 * Reject an unrepresentable inverse before resampling. */
export function affineMatrixError(matrix) {
  const [a,b,,c,d] = matrix;
  const determinant = a*d-b*c;
  if (!matrix.every(Number.isFinite) || !Number.isFinite(determinant) || determinant === 0 || !Number.isFinite(1/determinant) ||
      ![a/determinant,b/determinant,c/determinant,d/determinant].every(Number.isFinite)) {
    return 'Affine matrix exceeds the supported invertible numeric range.';
  }
  return null;
}
