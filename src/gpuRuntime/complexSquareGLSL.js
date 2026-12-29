// DANGEROUS ALTERNATIVE CODEPATH: GPU-resident Square and Power(2) avoid
// readback to the Float64 complexSquareInto kernel. Same factored formula;
// Float32 range/rounding apply. Keep square-root-contract-audit parity coverage.
export const COMPLEX_SQUARE_GLSL = `
float twiceProduct(vec2 pair) {
    // Keep the factor of two on the smaller operand. Reassociation on
    // Metal could double the larger one first and overflow a finite 2xy.
    // If even the smaller one overflows when doubled, so does the result.
    const float largest = 3.402823466e38;
    return clamp(2.0 * pair.x, -largest, largest) * pair.y;
}
vec2 complexSquare(vec2 z) {
    // Equal finite magnitudes cancel exactly. Once both channels overflow,
    // their stored words cannot establish that their squares were equal.
    highp uvec2 magnitude = floatBitsToUint(z) & 0x7fffffffu;
    float real = magnitude.x == magnitude.y
        ? (magnitude.x < 0x7f800000u ? 0.0 : uintBitsToFloat(0x7fc00000u))
        : (z.x - z.y) * (z.x + z.y);
    if (magnitude.x != magnitude.y && abs(real) < 1e-36) {
        real = scaleDown32(scaleUp32(z.x - z.y) * (z.x + z.y));
    }
    highp uint smaller = min(magnitude.x, magnitude.y);
    if (smaller == 0u) return vec2(real, 0.0);
    vec2 pair = magnitude.x < magnitude.y ? z : z.yx;
    float imag = twiceProduct(pair);
    if (subnormalComponent(smaller) || abs(imag) < 1e-36) {
        imag = scaleDown32(twiceProduct(vec2(scaleUp32(pair.x), pair.y)));
    }
    return vec2(real, imag);
}
`;
