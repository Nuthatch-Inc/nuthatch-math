// For phases reduced to [-π/4, π/4], the Taylor remainders are below
// 2.5e-8 for cosine and 2e-9 for sine.
export const REDUCED_PHASOR_GLSL = `
vec2 reducedPhasor(float x) {
    float t = x * x;
    float c = 1.0 + t * (-0.5 + t * (1.0/24.0 + t * (-1.0/720.0 + t/40320.0)));
    float s = x * (1.0 + t * (-1.0/6.0 + t * (1.0/120.0 + t * (-1.0/5040.0 + t/362880.0))));
    return vec2(c, s);
}
vec2 applyPhasorQuadrant(vec2 root, int quadrant) {
    int k = quadrant & 3;
    if (k == 0) return root;
    if (k == 1) return vec2(-root.y, root.x);
    if (k == 2) return -root;
    return vec2(root.y, -root.x);
}
`;

// Reduce in cycles before multiplying by 2π. Only the fractional turn
// contributes, and the polynomial then sees an angle within ±π/4.
export const PHASOR_FROM_TURNS_GLSL = `
${REDUCED_PHASOR_GLSL}
vec2 phasorFromTurns(float turns) {
    float fraction = turns - roundEven(turns);
    float quadrant = roundEven(4.0 * fraction);
    float angle = 6.283185307179586 * (fraction - 0.25 * quadrant);
    return applyPhasorQuadrant(reducedPhasor(angle), int(quadrant));
}
`;

// Include REDUCED_PHASOR_GLSL before this function. Work in units of π
// until the argument fits within one octant, preserving exact integer zeros.
export const NORMALIZED_SINC_GLSL = `
float normalizedSinc(float x) {
    const float pi = 3.141592653589793;
    float u = abs(x);
    if (u < 1e-8) return 1.0;
    float nearest = round(u);
    if (u == nearest) return 0.0;
    float offset = u - nearest;
    float sine = abs(offset) <= 0.25
        ? reducedPhasor(pi * offset).y
        : sign(offset) * reducedPhasor(pi * (0.5 - abs(offset))).x;
    return (mod(nearest, 2.0) == 0.0 ? sine : -sine) / (pi * u);
}
`;
