import { REDUCED_PHASOR_GLSL } from './reducedPhasorGLSL.js';

// Upper half of a 32 × 32 bit product in WebGL 2.
export const PRODUCT_HIGH_GLSL = `
uint productHigh(uint a, uint b) {
    uint al = a & 65535u, ah = a >> 16;
    uint bl = b & 65535u, bh = b >> 16;
    uint first = (al * bl) >> 16;
    uint second = ah * bl + first;
    uint third = al * bh + (second & 65535u);
    return ah * bh + (second >> 16) + (third >> 16);
}
`;

// GLSL operations on a fractional turn stored in two unsigned 32-bit words,
// least significant word first. Include REDUCED_PHASOR_GLSL and use highp ints.
export const FRACTIONAL_TURN_GLSL = `
uvec2 phaseAdd(uvec2 a, uvec2 b) {
    uint low = a.x + b.x;
    return uvec2(low, a.y + b.y + uint(low < a.x));
}
${PRODUCT_HIGH_GLSL}
float phaseRadians(uvec2 cycles) {
    // Take integer absolute value before conversion. A signed high word plus
    // an almost-one low word catastrophically cancels for small negative phase.
    bool negative=(cycles.y&2147483648u)!=0u;
    uvec2 magnitude=negative?phaseAdd(~cycles,uvec2(1u,0u)):cycles;
    float reduced=float(magnitude.y)*(1.0/4294967296.0)
                 +float(magnitude.x)*(1.0/18446744073709551616.0);
    return (negative?-6.28318530717958647692:6.28318530717958647692)*reduced;
}
// Subtract the nearest quarter turn in integer arithmetic. A small residual
// survives even when the full angle would round to π/2 or π.
int phaseQuadrant(uvec2 cycles) {
    return int((cycles.y + 0x20000000u) >> 30);
}
float quadrantResidual(uvec2 cycles, int quadrant, float tailRadians) {
    uvec2 offset = uvec2(cycles.x, cycles.y - (uint(quadrant) << 30));
    return phaseRadians(offset) + tailRadians;
}
vec2 fractionalTurnPhasor(uvec2 cycles, float tailRadians) {
    int quadrant = phaseQuadrant(cycles);
    return applyPhasorQuadrant(reducedPhasor(quadrantResidual(cycles, quadrant, tailRadians)), quadrant);
}
`;

// Fractional cycles on integer-coordinate sample grids. Keep the fraction in
// unsigned 64-bit words until the final bounded Float32 trigonometric argument.
// Shared by linear Fourier waves and quadratic chirps; no CPU pixel fallback.
export const INTEGER_PHASE_GLSL = `
precision highp int;
${REDUCED_PHASOR_GLSL}
${FRACTIONAL_TURN_GLSL}
uniform uvec2 u_cycles_x;
uniform uvec2 u_cycles_y;
uniform uvec2 u_cycles_constant;
uniform float u_tail_x,u_tail_y,u_tail_constant;
float linearPhaseTail(vec2 point) {
    return (u_tail_x*point.x+u_tail_y*point.y+u_tail_constant)*3.4061215800865545e-19;
}
uvec2 phaseMultiply(uvec2 a, int b) {
    uint magnitude = uint(abs(b));
    uvec2 product = uvec2(a.x * magnitude, a.y * magnitude + productHigh(a.x,magnitude));
    return b < 0 ? phaseAdd(~product,uvec2(1u,0u)) : product;
}
uvec2 linearPhaseWords(ivec2 point) {
    return phaseAdd(phaseAdd(phaseMultiply(u_cycles_x, point.x),
                             phaseMultiply(u_cycles_y, point.y)), u_cycles_constant);
}
// Translate before taking the fractional turn, including its Float32 tail.
// The two plane-wave generators supply the integer part of the phase origin.
uniform ivec2 u_waveOrigin;
uniform ivec4 u_waveStep;
vec2 linearPhasor(ivec2 samplePoint) {
    ivec2 point = samplePoint - u_waveOrigin;
    int quarters = 0;
    if (u_waveStep.w > 0) {
        // Exact axial sample step in quarter turns. Only the signed
        // remainder is multiplied by a rounded reciprocal.
        int delta = point.x * u_waveStep.x + point.y * u_waveStep.y + u_waveStep.z;
        quarters = delta / u_waveStep.w;
        point = ivec2(delta - quarters * u_waveStep.w, 0);
    }
    uvec2 cycles = linearPhaseWords(point);
    cycles.y += uint(quarters) << 30;
    return fractionalTurnPhasor(cycles, linearPhaseTail(vec2(point)));
}
// scale sin²(phase/2). Evaluate about the closest dark, half or bright
// fringe so exact levels survive a downstream inclusive threshold.
float scaledHalfPhaseSineSquared(uvec2 cycles, float tailRadians, float scale) {
    int quadrant = phaseQuadrant(cycles);
    float offset = quadrantResidual(cycles, quadrant, tailRadians);
    if ((quadrant & 1) != 0) {
        float sine = reducedPhasor(offset).y;
        return scale * (0.5 + (quadrant == 1 ? 0.5 : -0.5) * sine);
    }
    float s = reducedPhasor(0.5 * offset).y;
    if (quadrant == 0 && abs(scale) > 1.0 && abs(s) < 1.0842021724855044e-19 && s != 0.0) {
        // Below 2^-63, s*s can flush to zero even for a normal final
        // intensity. Drivers may reassociate (scale*s)*s. Multiply s by
        // 2^lift and divide the scale by 4^lift, leaving |scale| in [1/4,1).
        uint exponent = (floatBitsToUint(abs(scale)) >> 23u) - 127u;
        uint lift = (exponent >> 1u) + 1u;
        s = uintBitsToFloat(floatBitsToUint(s) + (lift << 23u));
        scale = uintBitsToFloat(floatBitsToUint(scale) - (lift << 24u));
    }
    float dim = (scale * s) * s;
    return quadrant == 0 ? dim : scale - dim;
}
`;
