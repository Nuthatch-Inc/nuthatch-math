import { PROJECTED_EDGES_GLSL } from './projectedEdges.js';

/**
 * DANGEROUS ALTERNATIVE CODEPATH: WebGL runtime counterpart of the Float64
 * delta.js models. GPU runs both live and saved generation; model parity is
 * independently audited. Remove the models if their API is retired.
 *
 * Each shape uses signed distance to its boundary. A nonnegative margin
 * includes the sample. Smoothing applies a cubic to the remaining fraction
 * of a one-pixel transition, retaining small nonzero values near the edge.
 */
const THIN_GEOMETRY = PROJECTED_EDGES_GLSL + `
uniform bool u_smoothEdge;
uniform float u_spacing;
uniform ivec4 u_halfPixel;
uniform ivec4 u_innerLeft, u_innerRight, u_innerBottom, u_innerTop;
uniform vec4 u_innerTail;

float distanceToEdge(ivec4 d, float tail, bool smoothEdge) {
    float offset = signedDistance(d, tail);
    if (!smoothEdge) return offset;
    // Center the transition on the exact half-amplitude boundary.
    // Near its dark end, add the half pixel before conversion instead
    // so a small positive coverage never comes from subtracting two halves.
    float scale = u_spacing / 18014398509481984.0;
    float pixels = offset * scale;
    if (pixels < -0.25 && pixels > -0.75) return signedDistance(d + u_halfPixel, tail) * scale;
    return 0.5 + pixels;
}

float insideStrip(Position p, ivec4 lo, ivec4 hi, vec2 residual, bool smoothEdge) {
    return min(distanceToEdge(p.whole - lo, p.tail - residual.x, smoothEdge),
               distanceToEdge(hi - p.whole, residual.y - p.tail, smoothEdge));
}

float wall(Position p, float outer, ivec4 innerLo, ivec4 innerHi, vec2 residual) {
    // Include both opposing walls, also if thickness exceeds their spacing.
    float inner = max(distanceToEdge(innerLo - p.whole, residual.x - p.tail, u_smoothEdge),
                      distanceToEdge(p.whole - innerHi, p.tail - residual.y, u_smoothEdge));
    return min(outer, inner);
}

float margin(Position u, Position v);

float fieldValue(Position u, Position v) {
    float d = margin(u, v);
    if (!u_smoothEdge) return d >= 0.0 ? u_amplitude : 0.0;
    float t = clamp(d, 0.0, 1.0);
    return u_amplitude * (t*t*(3.0 - 2.0*t));
}
`;

export const FS_LINE_DELTA = THIN_GEOMETRY + `
float margin(Position u, Position v) {
    return insideStrip(u, u_left, u_right, u_edgeTail.xy, u_smoothEdge);
}
`;

export const FS_CROSS = THIN_GEOMETRY + `
float margin(Position u, Position v) {
    return max(insideStrip(u, u_left, u_right, u_edgeTail.xy, u_smoothEdge),
               insideStrip(v, u_bottom, u_top, u_edgeTail.zw, u_smoothEdge));
}
`;

export const FS_CORRAL = THIN_GEOMETRY + `
float margin(Position u, Position v) {
    // The opposite axis clips each wall pair at the outer corners even
    // when its own perpendicular edge is smoothed.
    float vertical = insideStrip(v, u_bottom, u_top, u_edgeTail.zw, false) >= 0.0
        ? wall(u, insideStrip(u, u_left, u_right, u_edgeTail.xy, u_smoothEdge),
               u_innerLeft, u_innerRight, u_innerTail.xy) : -1.0;
    float horizontal = insideStrip(u, u_left, u_right, u_edgeTail.xy, false) >= 0.0
        ? wall(v, insideStrip(v, u_bottom, u_top, u_edgeTail.zw, u_smoothEdge),
               u_innerBottom, u_innerTop, u_innerTail.zw) : -1.0;
    return max(vertical, horizontal);
}
`;
