import { SMALL_COMPONENT_GLSL } from './scaledComplexGLSL.js';

// Ratio with a positive scale and |value| <= scale. Mantissa/exponent division
// keeps the reciprocal in the normal Float32 range on GPUs which flush
// subnormals. Recover stored subnormal inputs before any floating-point tests.
export const SCALED_RATIO_GLSL = `${SMALL_COMPONENT_GLSL}
float scaledRatio(float value, float scale) {
    highp uint v = floatBitsToUint(value);
    bool small = subnormalComponent(v & 0x7fffffffu);
    if (small || scale > 18446744073709551616.0 || scale < 5.421010862427522e-20) {
        if ((v & 0x7fffffffu) == 0u) return value;
        // WebGL2/GLSL ES 3.00 has bit conversion, but no frexp. Set both
        // exponents to 127 and divide signed mantissas in [1,2).
        highp uint s = floatBitsToUint(scale);
        highp int adjustment = 0;
        if (small) { v = floatBitsToUint(scaleUp32(value)); adjustment -= 32; }
        if (subnormalComponent(s)) { s = floatBitsToUint(scaleUp32(scale)); adjustment += 32; }
        highp int exponent = int((v >> 23u) & 255u) - int((s >> 23u) & 255u) + adjustment;
        float numerator = uintBitsToFloat((v & 0x807fffffu) | 0x3f800000u);
        float denominator = uintBitsToFloat((s & 0x007fffffu) | 0x3f800000u);
        return (numerator / denominator) * exp2(float(exponent));
    }
    return value / scale;
}
`;
