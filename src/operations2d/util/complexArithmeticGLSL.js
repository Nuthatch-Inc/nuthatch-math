import { SMALL_COMPONENT_GLSL } from '../../gpuRuntime/scaledComplexGLSL.js';

export const BINARY_ADD_GLSL = `
${SMALL_COMPONENT_GLSL}
// A difference of two normal Float32 values can also be subnormal.
// Above 2^-100 neither a subnormal term nor the difference can affect
// the rounded sum this way. Keep ordinary addition on the direct path.
float addComponent(float a, float b) {
    uvec2 bits = floatBitsToUint(vec2(a, b)) & 0x7fffffffu;
    if (bits.y == 0u) return a;
    if (bits.x == 0u) return b;
    if (max(bits.x, bits.y) >= 0x0d800000u) return a + b;
    return scaleDown32(scaleUp32(a) + scaleUp32(b));
}
`;

export const BINARY_PRODUCT_GLSL = `
${SMALL_COMPONENT_GLSL}
// Keep products on their own binary scales until they have been combined.
// A weak input can multiply a strong one to give an ordinary result.
vec2 binaryParts(float value) {
    uint bits = floatBitsToUint(value);
    if ((bits & 0x7fffffffu) == 0u) return vec2(0.0, -2048.0);
    float exponent = -127.0;
    if ((bits & 0x7f800000u) == 0u) {
        bits = floatBitsToUint(scaleUp32(value));
        exponent -= 32.0;
    }
    return vec2(uintBitsToFloat((bits & 0x807fffffu) | 0x3f800000u),
                float((bits >> 23u) & 255u) + exponent);
}

// Exact magnitude of a 24 × 24 bit product, as two base-2^24 digits.
// Each 12-bit partial product fits in one word. This also avoids driver
// contraction of one product with a subtraction of another rounded one.
ivec2 productDigits(float a, float b) {
    uvec2 m = (floatBitsToUint(vec2(a, b)) & 0x7fffffu) | 0x800000u;
    uvec2 hi = m >> 12u, lo = m & 4095u;
    uint crossTerm = hi.x * lo.y + lo.x * hi.y;
    uint low = lo.x * lo.y + ((crossTerm & 4095u) << 12u);
    uint high = hi.x * hi.y + (crossTerm >> 12u) + (low >> 24u);
    return ivec2(high, low & 0xffffffu);
}

vec2 productSum(vec2 a, vec2 b, vec2 c, vec2 d) {
    float first = a.x * b.x, second = c.x * d.x;
    float e = a.y + b.y, f = c.y + d.y;
    if (first * second < 0.0 && abs(e - f) <= 2.0) {
        // Align both products before subtracting. The low digit can
        // decide the sign of the next principal square root.
        float base = min(e, f);
        ivec2 digits = productDigits(a.x, b.x) * (1 << int(e - base))
                     - productDigits(c.x, d.x) * (1 << int(f - base));
        digits.x += digits.y >> 24;
        float diff = float(digits.x) + float(digits.y & 0xffffff) / 16777216.0;
        // Two 23-bit fractional parts and a 24-bit digit leave 22 bits.
        return vec2((first < 0.0 ? -diff : diff) / 4194304.0, base);
    }
    float base = max(e, f);
    return vec2(first * exp2(e - base) + second * exp2(f - base), base);
}

// GPU division can otherwise compute x * reciprocal(x) one step below 1.
float componentRatio(float x, float denominator) {
    return abs(x) == denominator ? sign(x) : x / denominator;
}

// The ratio of significands is normal or exactly zero. Restore its
// exponent with one rounding to a subnormal when needed.
float scaledRatio(vec2 p, vec2 divisor) {
    if (p.x == 0.0) return 0.0;
    uint bits = floatBitsToUint(componentRatio(p.x, divisor.x));
    int exponent = int((bits >> 23u) & 255u) + int(p.y - divisor.y);
    uint signBit = bits & 0x80000000u;
    if (exponent >= 255) return uintBitsToFloat(signBit | 0x7f800000u);
    if (exponent < -24) return uintBitsToFloat(signBit);
    bool tiny = exponent <= 0;
    uint shifted = uint(tiny ? exponent + 32 : exponent);
    float value = uintBitsToFloat((bits & 0x807fffffu) | (shifted << 23u));
    return tiny ? scaleDown32(value) : value;
}

// Multiply uses a zero floor argument. Divide supplies its positive
// epsilon both as a float and as a significand/exponent pair.
vec2 finiteProduct(vec2 z, vec2 w, uvec4 bits, float epsilon, vec2 floorParts) {
    bool divide = floorParts.x > 0.0;
    // With nonzero operands in [2^-28,2^28], products and the ordinary
    // quotient fit comfortably. Unsigned subtraction maps zero to UINT_MAX.
    if (all(lessThanEqual(bits, uvec4(0x4d800000u))) &&
        all(greaterThanEqual(bits - 1u, uvec4(0x317fffffu))) && floorParts.y <= 55.0) {
        vec2 r = divide ? vec2(w.x, -w.y) : w;
        vec2 p = z.x * r, q = z.y * vec2(-r.y, r.x);
        vec2 sum = p + q;
        if (all(greaterThanEqual(64.0 * abs(sum), min(abs(p), abs(q))))) {
            if (!divide) return sum;
            float den = max(dot(w, w), epsilon);
            return vec2(componentRatio(sum.x, den), componentRatio(sum.y, den));
        }
    }

    vec2 a = binaryParts(z.x), b = binaryParts(z.y);
    vec2 c = binaryParts(w.x), d = binaryParts(w.y);
    vec2 divisor = vec2(1.0, 0.0);
    if (divide) {
        divisor = productSum(c, c, d, d);
        // The norm coefficient lies in [1,8). Compare it to the floor
        // without evaluating an out-of-range square or epsilon.
        float gap = floorParts.y - divisor.y;
        if (gap >= 3.0) divisor = floorParts;
        else if (gap >= 0.0) divisor.x = max(divisor.x, floorParts.x * exp2(gap));
        d.x = -d.x;
    }
    vec2 re = productSum(a, c, vec2(-b.x, b.y), d);
    vec2 im = productSum(a, d, b, c);
    return vec2(scaledRatio(re, divisor), scaledRatio(im, divisor));
}
`;
