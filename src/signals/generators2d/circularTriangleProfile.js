import { DISK_SCALE_GLSL } from './circularApertureProfile.js';

// Normalized disk overlap. Near the edge the usual acos(u)-u*sqrt(1-u²)
// subtracts almost equal terms. With s=sqrt(1-u²), integrate
// 2s²/sqrt(1-s²) term by term instead. For u>0.9 the omitted terms contribute
// less than 1.5e-8 absolutely; the relative truncation bound is below 5e-7.
export function circularTriangleProfile(u, s2 = (1 - u) * (1 + u)) {
  if (s2 <= 0) return 0;
  const s = Math.sqrt(s2);
  const overlap = u > 0.9
    ? s * s2 * (2/3 + s2 * (1/5 + s2 * (3/28 + s2 * (5/72 + s2 * (35/704 + s2 * (63/1664 + s2 * 77/2560))))))
    : Math.acos(u) - u * s;
  return 2 / Math.PI * overlap;
}

// Compare before dividing by the diameter. For example (7/25, 24/25)
// can have length below 1 in Float32 even though 7² + 24² = 25² exactly.
export const CIRCULAR_TRIANGLE_GLSL = `
${DISK_SCALE_GLSL}
float circularTriangleProfile(vec2 point, float diameter) {
    if (max(abs(point.x), abs(point.y)) >= diameter) return 0.0;
    float scale = diskScale(diameter);
    vec2 p = point * scale;
    float d = diameter * scale;
    float r2 = dot(p, p), d2 = d * d;
    if (r2 >= d2) return 0.0;
    // Subtract lengths at a known radius. In particular, d² can round by
    // a substantial fraction of the squared gap one step inside the disk.
    float r = sqrt(r2);
    float exact = p.x == 0.0 || p.y == 0.0 ? max(abs(p.x), abs(p.y)) : round(r);
    bool known = exact * exact == r2 && exact < d;
    if (known) r = exact;
    float u = r / d;
    float s2 = known ? ((d - r) / d) * (1.0 + u) : (d2 - r2) / d2;
    float s = sqrt(s2);
    float overlap = u > 0.9
        ? s * s2 * (2.0/3.0 + s2 * (1.0/5.0 + s2 * (3.0/28.0 + s2 * (5.0/72.0 + s2 * (35.0/704.0 + s2 * (63.0/1664.0 + s2 * 77.0/2560.0))))))
        : acos(u) - u * s;
    return 0.636619772368 * overlap;
}
`;
