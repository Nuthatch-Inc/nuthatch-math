import { SCALED_COMPLEX_GLSL } from './scaledComplexGLSL.js';
import { NONFINITE_MAGNITUDE_GLSL } from './nonfiniteMagnitudeGLSL.js';

// DANGEROUS ALTERNATIVE CODEPATH: GPU counterpart of logComplexMagnitude.js.
// Required for GPU-resident complex data; actual shader parity is audited.
// Callers handle zero and nonfinite magnitudes before applying a finite floor.
export const LOG_SCALED_COMPLEX_MAGNITUDE_GLSL = `
// Only for cancellation between y² and 1−x², 1/2 <= x < 1, 0 < y <= x.
// Square the 24-bit significands in two words. Integer sums avoid GPU
// contraction or reassociation of a floating-point error correction.
float unitCircleDifference(float x, float y) {
    highp uvec2 bits = floatBitsToUint(vec2(x, y));
    highp uvec2 m = (bits & 0x7fffffu) | 0x800000u;
    highp uvec2 a = m >> 16u, b = m & 65535u;
    highp uvec2 lo = b * b;
    highp uvec2 mid = 2u * a * b + (lo >> 16u);
    highp uvec2 hi = a * a + (mid >> 16u);
    lo = (lo & 65535u) | (mid << 16u);

    // x² has denominator 2^48. Bring x²−1 to the scale of y².
    // The cancellation test implies y > 2^-12, so shift <= 22.
    highp uint shift = 2u * (126u - (bits.y >> 23u));
    hi.x -= 65536u;
    if (shift != 0u) {
        hi.x = (hi.x << shift) | (lo.x >> (32u - shift));
        lo.x <<= shift;
    }
    highp uint low = lo.x + lo.y;
    // Use a signed low word so small negative results keep all their bits.
    highp int high = int(hi.x + hi.y + uint(low < lo.x) + (low >> 31u));
    return (float(high) * 4294967296.0 + float(int(low))) * uintBitsToFloat((79u - shift) << 23u);
}
float logScaledComplexMagnitude(vec2 value, float scale, vec2 normalized) {
    if (scale >= 0.5 && scale <= 1.125) {
        float y = min(abs(value.x), abs(value.y));
        float yy = y * y;
        float delta = (scale - 1.0) * (scale + 1.0) + yy;
        if (abs(delta) < 0.125) {
            if (scale < 1.0 && abs(delta) < 0.25 * yy)
                delta = unitCircleDifference(scale, y);
            // ½ log(1+delta) = atanh(t), |t| <= 1/15.
            float t = delta / (2.0 + delta), t2 = t * t;
            return t * (1.0 + t2 * (1.0/3.0 + t2 * (1.0/5.0 + t2/7.0)));
        }
    }
    return log(scale) + 0.5 * log(dot(normalized, normalized));
}
`;

export const LOG_COMPLEX_MAGNITUDE_GLSL = `${SCALED_COMPLEX_GLSL}
${NONFINITE_MAGNITUDE_GLSL}
${LOG_SCALED_COMPLEX_MAGNITUDE_GLSL}
float logNonzeroComplexMagnitude(vec2 value) {
  float scale = max(abs(value.x), abs(value.y));
  return logScaledComplexMagnitude(value, scale, scaleComplex(value, scale));
}
`;
