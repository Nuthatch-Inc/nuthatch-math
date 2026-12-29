// A phase is stored as high + low radians. Both terms are needed before
// conversion to a unit vector. Multiplying two rounded factors also loses
// bits, even when neither factor has a low part. Recover that error with
// integer operations so a GLSL compiler cannot reassociate it away.
export const PHASE_PRODUCT_GLSL = `
uint phaseSignificand(uint x) {
    return (x & 0x007fffffu) | 0x00800000u;
}

// Restore the units of an integer difference without first materializing
// its scale as a float. Metal can turn a tiny scale into zero even when the
// scaled difference is normal. This matters for sums as well as products.
float phaseScaledDifference(int difference, int shift, float signSource) {
    if (difference == 0) return 0.0;
    uint bits = floatBitsToUint(float(difference));
    int exponent = int((bits >> 23u) & 255u) + shift;
    if (exponent <= 0) return 0.0;
    uint signedBits = bits ^ (floatBitsToUint(signSource) & 0x80000000u);
    return uintBitsToFloat((signedBits & 0x807fffffu) | (uint(exponent) << 23u));
}

float phaseProductTail(float a, float b, float product) {
    uint x = floatBitsToUint(abs(a)), y = floatBitsToUint(abs(b));
    uint p = floatBitsToUint(abs(product));
    uint ex = x >> 23u, ey = y >> 23u, ep = p >> 23u;
    if (ex == 0u || ey == 0u || ep == 0u || ep == 255u) return 0.0;
    // Express the reference in units of 2^(ex + ey - 300). For the
    // rounded product the shift is 23 or 24. A nearby reference also
    // works if the signed difference fits in the low word (see polarRadius).
    uint shift = ep + 150u - ex - ey;
    uint diff = phaseSignificand(x) * phaseSignificand(y) - (phaseSignificand(p) << shift);
    return phaseScaledDifference(int(diff), int(ex + ey) - 300, product);
}

vec2 phaseProduct(vec2 a, vec2 b) {
    float product = a.x * b.x;
    float rest = phaseProductTail(a.x, b.x, product) + (a.x*b.y + a.y*b.x);
    return vec2(product, rest + a.y*b.y);
}

// With |a| >= |b| the addition error is b - (sum - a). Use the
// stored significands to form sum - a. In float-only arithmetic a shader
// optimizer can simplify b - ((a+b) - a) to zero. Cancellation by more
// than one exponent step makes the original subtraction exact.
vec2 phaseSum(float a, float b) {
    if (abs(a) < abs(b)) { float t = a; a = b; b = t; }
    float s = a + b;
    if (s == a) return vec2(s, b);
    uint x = floatBitsToUint(abs(a)), y = floatBitsToUint(abs(s));
    uint ex = x >> 23u, ey = y >> 23u, e = min(ex, ey);
    if (e == 0u || ey == 255u || ey + 1u < ex) return vec2(s, 0.0);
    int diff = int(phaseSignificand(y) << (ey - e)) - int(phaseSignificand(x) << (ex - e));
    float change = phaseScaledDifference(diff, int(e) - 150, a);
    return vec2(s, b - change);
}

vec2 phaseAdd(vec2 a, vec2 b) {
    vec2 s = phaseSum(a.x, b.x);
    return phaseSum(s.x, s.y + (a.y + b.y));
}

// Keep both rounding errors until after cancellation. Otherwise the
// driver can fuse only one product with the addition, leaving even
// z * conjugate(z) with an imaginary component.
float sumOfProducts(float a, float b, float c, float d) {
    float p = a*b, q = c*d;
    return phaseAdd(vec2(p, phaseProductTail(a, b, p)),
                    vec2(q, phaseProductTail(c, d, q))).x;
}

vec2 complexProduct(vec2 a, vec2 b) {
    return vec2(sumOfProducts(a.x, b.x, -a.y, b.y),
                sumOfProducts(a.x, b.y, a.y, b.x));
}
`;
