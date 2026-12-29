// Exact powers of two keep squares in range without shifting the boundary.
export function diskScale(size) {
  return size > 2 ** 500 ? 2 ** -768 : size < 2 ** -500 ? 2 ** 768 : 1;
}

// Negative inside the disk, zero on its rim, positive outside.
export function compareDiskRadius(x, y, diameter) {
  // Scale before halving so even the smallest positive diameter has an interior.
  if (Math.max(Math.abs(x), Math.abs(y)) > diameter) return 1;
  const scale = diskScale(diameter);
  const sx = x * scale, sy = y * scale, radius = (diameter * scale) * .5;
  const distance2 = sx * sx + sy * sy, radius2 = radius * radius;
  return distance2 < radius2 ? -1 : distance2 === radius2 ? 0 : 1;
}

export function circularApertureProfile(x, y, diameter) {
  return .5 * (1 - compareDiskRadius(x, y, diameter));
}

export const DISK_SCALE_GLSL = `
float diskScale(float size) {
  return size > exp2(60.0) ? exp2(-96.0) : size < exp2(-60.0) ? exp2(96.0) : 1.0;
}
`;

export const DISK_RELATION_GLSL = `
${DISK_SCALE_GLSL}
float compareDiskRadius(vec2 p, float radius) {
  if (max(abs(p.x), abs(p.y)) > radius) return 1.0;
  // Exact powers of two keep squared values in range even at the largest
  // Float32 radius, where log2(radius) can round up to 128.
  float scale = diskScale(radius);
  vec2 point = p * scale;
  float r = radius * scale;
  float distance2 = dot(point, point), radius2 = r * r;
  return distance2 < radius2 ? -1.0 : distance2 == radius2 ? 0.0 : 1.0;
}
`;

export const CIRCULAR_APERTURE_PROFILE_GLSL = `
${DISK_RELATION_GLSL}
float circularApertureProfile(vec2 p, float radius) {
  return 0.5 * (1.0 - compareDiskRadius(p, radius));
}
float annularApertureProfile(vec2 p, float outerRadius, float innerRadius) {
  float outer = circularApertureProfile(p, outerRadius);
  // Zero diameter is no obstruction, not a one-sample puncture at the origin.
  float inner = innerRadius > 0.0 ? circularApertureProfile(p, innerRadius) : 0.0;
  return outer - inner;
}
`;
