// The larger addend and the rounded sum have the same sign. Taking their
// absolute values keeps GPU compilers from rewriting (a + b) - a as b.
export const COMPENSATED_ADD_GLSL = `
vec2 compensatedAdd(vec2 a, vec2 b, out vec2 residual) {
    vec2 rounded = a + b;
    bvec2 swap = lessThan(abs(a), abs(b));
    vec2 large = mix(a, b, swap), small = mix(b, a, swap);
    vec2 consumed = abs(abs(rounded) - abs(large));
    vec2 remainder = abs(small) - consumed;
    // Keep the residual separate from the caller's existing correction when
    // the addends cancel. Otherwise fast-math can associate that correction
    // with the large addend and discard it before the subtraction.
    residual = mix(sign(small) * abs(remainder), -sign(small) * abs(remainder),
                   lessThan(remainder, vec2(0.0)));
    return rounded;
}
`;
