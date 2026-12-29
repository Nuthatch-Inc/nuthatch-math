// Normalize without a subnormal reciprocal at either end of float range.
// Power-of-two prescaling is exact for normal results; keeps the final divisor
// moderate even on WebGL backends that flush subnormal intermediates to zero.
export const SCALED_COMPLEX_GLSL = `
vec2 scaleComplex(vec2 z, float scale) {
    if (scale > 1.0e19) {
        z *= 5.421010862427522e-20; // 2^-64
        scale *= 5.421010862427522e-20;
    } else if (scale < 1.0e-19) {
        z *= 18446744073709551616.0; // 2^64
        scale *= 18446744073709551616.0;
    }
    return z / scale;
}
`;

// A stored Float32 can be nonzero even when arithmetic on the GPU treats it
// as zero. Restore the significand before scaling. A subnormal has value
// ±mantissa × 2^-149, so multiplying by 2^32 needs only normal intermediates.
export const SMALL_COMPONENT_GLSL = `
bool subnormalComponent(highp uint magnitude) {
    return magnitude != 0u && magnitude < 0x00800000u;
}
const float two32 = 4294967296.0;
float scaleUp32(float x) {
    highp uint bits = floatBitsToUint(x);
    highp uint magnitude = bits & 0x7fffffffu;
    if (magnitude >= 0x00800000u) return x * two32;
    float units = float(magnitude) * 6.018531076210112e-36; // 2^-117
    return (bits & 0x80000000u) == 0u ? units : -units;
}
vec2 scaleUp32(vec2 z) {
    return vec2(scaleUp32(z.x), scaleUp32(z.y));
}

// Undo the factor of 2^32. If the result is subnormal, round to units
// of 2^-149 and store its bits without a subnormal arithmetic operation.
float scaleDown32(float x) {
    if (!(abs(x) < 5.048709793414476e-29)) return x / two32; // 2^-94
    highp uint signBit = floatBitsToUint(x) & 0x80000000u;
    highp uint units = uint(roundEven(abs(x) * 1.661534994731145e35)); // 2^117
    return uintBitsToFloat(signBit | units);
}
vec2 scaleDown32(vec2 z) {
    return vec2(scaleDown32(z.x), scaleDown32(z.y));
}
`;
