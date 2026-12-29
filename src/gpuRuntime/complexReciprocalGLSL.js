// DANGEROUS ALTERNATIVE CODEPATH: Invert and Power(-1) work on resident
// textures. Compare with complexReciprocalInto in common-scalar-audit.
// Callers handle zero (different conventions), NaN and infinity separately.
export const COMPLEX_RECIPROCAL_GLSL = `
vec2 finiteReciprocal(vec2 z, highp uvec2 magnitude) {
    vec2 conjugate = vec2(z.x, -z.y);
    float scale = uintBitsToFloat(max(magnitude.x, magnitude.y));
    if (scale >= 1.0 / two32 && scale <= two32) {
        // Here the squared length lies in [2^-64, 2^65]. A direct quotient
        // keeps both components on their original axes and preserves zero.
        float denominator = dot(z, z);
        vec2 result = conjugate / denominator;
        if ((magnitude.x != 0u && abs(result.x) < 1e-36) ||
            (magnitude.y != 0u && abs(result.y) < 1e-36)) {
            return scaleDown32(scaleUp32(conjugate) / denominator);
        }
        return result;
    }
    // Normalize first when squaring either component could overflow or
    // underflow. A very small input gives a large reciprocal and vice versa.
    bool small = scale < 1.0;
    if (small) {
        conjugate = scaleUp32(conjugate);
        scale = max(abs(conjugate.x), abs(conjugate.y));
    }
    vec2 direction = scaleComplex(conjugate, scale);
    vec2 numerator = direction / dot(direction, direction);
    return small ? (numerator / scale) * two32 : scaleDown32(numerator / (scale / two32));
}
`;
