// Ratio with a positive scale and |value| <= scale. Mantissa/exponent division
// keeps the reciprocal in the normal Float32 range on GPUs which flush
// subnormals. It does not make subnormal inputs/outputs portable across GPUs.
export const SCALED_RATIO_GLSL = `
float scaledRatio(float value, float scale) {
    if (scale > 18446744073709551616.0 || scale < 5.421010862427522e-20) {
        if (value == 0.0) return 0.0;
        // WebGL2/GLSL ES 3.00 has bit conversion, but no frexp. Set both
        // exponents to 127 and divide signed mantissas in [1,2).
        highp uint v = floatBitsToUint(value), s = floatBitsToUint(scale);
        highp int adjustment = 0;
        // Support subnormals on devices that retain them; other devices may
        // already have flushed those inputs to zero before this function.
        if ((v & 0x7f800000u) == 0u) { v = floatBitsToUint(value * 18446744073709551616.0); adjustment -= 64; }
        if ((s & 0x7f800000u) == 0u) { s = floatBitsToUint(scale * 18446744073709551616.0); adjustment += 64; }
        highp int exponent = int((v >> 23u) & 255u) - int((s >> 23u) & 255u) + adjustment;
        float numerator = uintBitsToFloat((v & 0x807fffffu) | 0x3f800000u);
        float denominator = uintBitsToFloat((s & 0x007fffffu) | 0x3f800000u);
        return (numerator / denominator) * exp2(float(exponent));
    }
    return value / scale;
}
`;
