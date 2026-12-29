// Inspect the stored words before an arithmetic operation or a clamp can discard NaN.
// Math.hypot gives an infinite component precedence over an accompanying NaN.
export const NONFINITE_MAGNITUDE_GLSL = `
highp uint nonfiniteMagnitudeBits(vec2 value) {
    highp uvec2 bits = floatBitsToUint(value) & 0x7fffffffu;
    if (max(bits.x, bits.y) < 0x7f800000u) return 0u;
    return any(equal(bits, uvec2(0x7f800000u))) ? 0x7f800000u : 0x7fc00000u;
}
`;
