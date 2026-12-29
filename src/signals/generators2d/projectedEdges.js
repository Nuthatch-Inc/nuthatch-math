import { rotationDirection } from '../../grid.js';
import { additionResidual, binary64Units, divideBinary64Units } from '../../math/binaryParts.js';

// Project the fractional center once. Keep its integer translation on the
// sample lattice, where a long diagonal must keep the same edge membership.
// For directions indistinguishable from a diagonal at texture precision,
// project onto x ± y and rotate by the remaining angle. This keeps the
// first-order change even one step from π/4. Retain the original angle
// elsewhere to avoid rounding a second time during range reduction.
function projectedFrame(p) {
  const { rotation, centerX, centerY, thickness = 0 } = p;
  let [c, s] = rotationDirection(rotation);
  let nx = 1, ny = 0;
  // A 30° or 60° normal puts one axial neighbor exactly half a pixel
  // away. Express the 1/2 directly, only for the authored angle.
  const k = Math.round(rotation / (Math.PI / 6));
  const halfAxis = Math.abs(k) < 6 && k % 3 !== 0 && rotation === k * Math.PI / 6;
  if (halfAxis) {
    c = Math.sign(c) * (k % 2 ? Math.sqrt(3) / 2 : .5);
    s = Math.sign(s) * (k % 2 ? .5 : Math.sqrt(3) / 2);
  } else if (Math.abs(rotation) <= Math.PI && (
    Math.abs(Math.fround(c)) === Math.abs(Math.fround(s)) ||
    Math.abs(c) === .5 || Math.abs(s) === .5
  )) {
    // A neighboring angle can also round to 1/2 in the original
    // coordinates. In that case the diagonal basis resolves the tie.
    nx = Math.sign(c);
    ny = Math.sign(s);
    [c, s] = rotationDirection(rotation - Math.atan2(ny, nx));
  }
  const diagonal = nx !== 0 && ny !== 0;
  // On a diagonal compare integer x ± y to the authored dimension
  // divided by √2. Rounding the two wall edges in pixel units would
  // otherwise lose some corners even with an exact direction vector.
  const spacing = diagonal ? Math.SQRT1_2 : 1;
  function halfExtent(length) {
    const units = length / (2 * spacing);
    const n = Math.round(units);
    return diagonal && n * Math.SQRT2 === length ? n : units;
  }
  const x0 = Math.abs(centerX) <= 16384 ? Math.round(centerX) : 0;
  const y0 = Math.abs(centerY) <= 16384 ? Math.round(centerY) : 0;
  const dx = centerX - x0, dy = centerY - y0;
  const x = nx * dx + ny * dy, y = nx * dy - ny * dx;
  const half = halfExtent(thickness);
  function edges(center, size = 0) {
    const radius = halfExtent(size);
    // Subtract ordinary offsets separately so changing a width by one
    // step still changes both boundaries. For a distant center, combine
    // the offset with its extent before clamping out-of-frame edges.
    const offset = Math.abs(center) <= 16384 ? center : 0;
    const left = center - offset - radius, right = center - offset + radius;
    return { offset, lo: left - half, hi: right + half, innerLo: left + half, innerHi: right - half };
  }
  return { x0, y0, nx, ny, c, s, spacing,
    u: edges(x*c + y*s, p.width),
    v: edges(y*c - x*s, p.height),
  };
}

// Signed base-2¹⁴ digits, first digit in units of 2⁻¹². Each
// remaining digit lies in [-8192,8192], keeping the shader's integer dot
// products in range even at 65536 per axis plus the translated origin.
// Edges beyond any possible projection can saturate without wrapping.
// Retain the remaining fraction of 2⁻⁵⁴ for very small widths and shifts.
function uploadDigits(gl, location, value) {
  if (location == null) return 0;
  const x = Math.max(-262144, Math.min(262144, value)) * 4096;
  const a = Math.round(x);
  const y = (x - a) * 16384, b = Math.round(y);
  const z = (y - b) * 16384, c = Math.round(z);
  const w = (z - c) * 16384, d = Math.round(w);
  gl.uniform4i(location, a, b, c, d);
  return w - d;
}

// Share the analytic support between the retained Float64 model
// consumers. The GPU receives the frame only, never a sampled field.
export function projectedEdgeModel(params) {
  const frame = projectedFrame(params);
  const { c, s } = frame;
  function distance(x, y, offset, edge) {
    const p = x*c, q = y*s;
    const shift = p - offset;
    if (!s) return (shift - edge) + additionResidual(p, -offset, shift);
    const d = (shift - edge) + q;
    // When the four terms nearly cancel, rounding their products first
    // can turn an outside sample into an included boundary. Compare the
    // represented coefficients, without widening the line by a tolerance.
    const scale = Math.abs(p) + Math.abs(q) + Math.abs(offset) + Math.abs(edge);
    if (!Number.isFinite(scale) || Math.abs(d) > 4*Number.EPSILON*scale) return d;
    const unit = binary64Units(1);
    return divideBinary64Units(binary64Units(x)*binary64Units(c) + binary64Units(y)*binary64Units(s)
      - unit*(binary64Units(offset) + binary64Units(edge)), unit);
  }
  const strip = (x,y,e) => Math.min(distance(x,y,e.offset,e.lo), -distance(x,y,e.offset,e.hi));
  const wall = (x,y,e,outer) => Math.min(outer, Math.max(
    -distance(x,y,e.offset,e.innerLo), distance(x,y,e.offset,e.innerHi)));
  return { ...frame, strip, wall };
}

export function setProjectedEdgeUniforms(gl, locs, params) {
  const { x0, y0, nx, ny, c, s, spacing, u, v } = projectedFrame(params);
  const upload = (location, value) => uploadDigits(gl, location, value);
  gl.uniform2i(locs.u_latticeOrigin, x0, y0);
  gl.uniform2i(locs.u_latticeNormal, nx, ny);
  gl.uniform4f(locs.u_projectionTail,
    upload(locs.u_cos, c), upload(locs.u_sin, s),
    upload(locs.u_centerU, u.offset), upload(locs.u_centerV, v.offset));
  gl.uniform4f(locs.u_edgeTail,
    upload(locs.u_left, u.lo), upload(locs.u_right, u.hi),
    upload(locs.u_bottom, v.lo), upload(locs.u_top, v.hi));
  if (locs.u_halfPixel != null) {
    gl.uniform1f(locs.u_spacing, spacing);
    upload(locs.u_halfPixel, .5 / spacing);
  }
  if (locs.u_innerLeft != null) {
    gl.uniform4f(locs.u_innerTail,
      upload(locs.u_innerLeft, u.innerLo), upload(locs.u_innerRight, u.innerHi),
      upload(locs.u_innerBottom, v.innerLo), upload(locs.u_innerTop, v.innerHi));
  }
}
