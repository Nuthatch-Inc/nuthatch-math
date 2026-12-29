import { compareDiskRadius, DISK_RELATION_GLSL } from '../circularApertureProfile.js';

// DANGEROUS ALTERNATIVE CODEPATH: retained Float64 model/standalone numerical
// API, compared against the canonical GPU kernel. Not an app rendering fallback.
// Remove if the model API is retired; do not use it for drag/release refinement.
export function radialTargetSample(x, y, p, hard) {
  if (compareDiskRadius(x, y, p.diameter) > 0) return 0;
  // The angular limit at the center does not exist. Preserve the explicit
  // theta=0 sample convention, avoiding platform-dependent atan(0,0).
  const turns = y === 0 ? (x < 0 ? .5 : 0) : x === 0 ? .25
    : Math.abs(x) === Math.abs(y) ? (x > 0 ? .125 : .375)
      : Math.atan2(Math.abs(y), x) / (2 * Math.PI);
  const cycles = turns * p.spokeCount / (hard ? 2 : 1);
  const distance = Math.abs(cycles - Math.floor(cycles + .5));
  // Exact quarter-cycle crossings have mean intensity, not a sign chosen by
  // cos(pi/2) rounding. Nearby samples are not snapped to a boundary.
  const wave = hard ? Math.sign(.25 - distance)
    : distance === .25 ? 0 : distance === .5 ? -1 : Math.cos(2 * Math.PI * distance);
  return .5 * (1 + p.contrast * wave);
}

// Shared by the production analytic renderer and standalone optics shader tool.
// Geometry wrappers differ in coordinate convention; the target math does not.
export const RADIAL_TARGET_GLSL = `
${DISK_RELATION_GLSL}
float radialTarget(vec2 p, float radius, float count, float contrast, bool hard) {
  if (compareDiskRadius(p, radius) > 0.0) return 0.0;
  float m = max(abs(p.x), abs(p.y));
  float turns;
  if (p.y == 0.0) turns = p.x < 0.0 ? 0.5 : 0.0;
  else if (p.x == 0.0) turns = 0.25;
  else if (abs(p.x) == abs(p.y)) turns = p.x > 0.0 ? 0.125 : 0.375;
  else turns = atan(abs(p.y) / m, p.x / m) / 6.283185307179586;
  float cycles = turns * count / (hard ? 2.0 : 1.0);
  float distance = abs(cycles - floor(cycles + 0.5));
  float wave = hard ? sign(0.25 - distance)
    : distance == 0.25 ? 0.0 : distance == 0.5 ? -1.0 : cos(6.283185307179586 * distance);
  return 0.5 * (1.0 + contrast * wave);
}
`;
