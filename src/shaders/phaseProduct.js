// A phase is stored as high + low radians. Both terms are needed before
// conversion to a unit vector. Multiplying two rounded factors also loses
// bits, even when neither factor has a low part. Recover that error with
// integer operations so a GLSL compiler cannot reassociate it away.
export const PHASE_PRODUCT_GLSL = `
uint phaseSignificand(uint x) {
    return (x & 0x007fffffu) | 0x00800000u;
}

float phaseProductTail(float a, float b, float product) {
    uint x = floatBitsToUint(abs(a)), y = floatBitsToUint(abs(b));
    uint p = floatBitsToUint(abs(product));
    uint ex = x >> 23u, ey = y >> 23u, ep = p >> 23u;
    if (ex == 0u || ey == 0u || ep == 0u || ep == 255u || ex + ey < 174u) return 0.0;
    // In units of 2^(ex + ey - 300), the rounded product has 23 or
    // 24 trailing zero bits. The signed remainder fits in the low word.
    uint shift = ep + 150u - ex - ey;
    uint diff = phaseSignificand(x) * phaseSignificand(y) - (phaseSignificand(p) << shift);
    float scale = uintBitsToFloat((ex + ey - 173u) << 23u);
    return sign(product) * float(int(diff)) * scale;
}

vec2 phaseProduct(vec2 a, vec2 b) {
    float product = a.x * b.x;
    float rest = phaseProductTail(a.x, b.x, product) + (a.x*b.y + a.y*b.x);
    return vec2(product, rest + a.y*b.y);
}
`;
