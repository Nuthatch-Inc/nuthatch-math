import { FRACTIONAL_TURN_GLSL } from '../gpuRuntime/integerPhaseGLSL.js';
import { REDUCED_PHASOR_GLSL } from '../gpuRuntime/reducedPhasorGLSL.js';

// Reduce radians by the nearest quarter turn for |angle| ≤ 4096 (|k| ≤ 2608).
// Split π/2 into 201/128 and a small remainder. Keeping the first subtraction
// in integers prevents a driver from rounding the combined multiple of π/2.
export const BOUNDED_RADIAN_PHASOR_GLSL = `
${REDUCED_PHASOR_GLSL}
vec2 boundedRadianPhasor(float angle) {
    int quadrant = int(floor(angle * 0.63661977236758134 + 0.5));
    if (quadrant == 0) return reducedPhasor(angle);
    int coarse = int(floor(angle)) * 128 - quadrant * 201;
    float x = (float(coarse) / 128.0 + fract(angle)) - float(quadrant) * 0.00048382679489661923;
    return applyPhasorQuadrant(reducedPhasor(x), quadrant);
}
`;

// Reduce any finite stored Float32 phase to a fraction of one turn before
// evaluating the sine and cosine. Both reducers require highp integers.
export const RADIAN_PHASOR_GLSL = `
${BOUNDED_RADIAN_PHASOR_GLSL}
${FRACTIONAL_TURN_GLSL}
// floor(2^224 / (2π)), least significant word first, with a zero guard word.
const uint inverseTurn[8] = uint[8](0x7f9458eau, 0x4f10e410u, 0x36d8a566u, 0x7d4d3770u,
    0x7f09d5f4u, 0x9391054au, 0x28be60dbu, 0u);
uint inverseTurnWord(int bit) {
    int word = bit / 32;
    int shift = bit & 31;
    if (shift == 0) return inverseTurn[word];
    return (inverseTurn[word] >> shift) | (inverseTurn[word + 1] << (32 - shift));
}
vec2 radianPhasor(float angle) {
    if (abs(angle) <= 4096.0) return boundedRadianPhasor(angle);
    if (isinf(angle) || isnan(angle)) return vec2(uintBitsToFloat(0x7fc00000u));

    uint bits = floatBitsToUint(abs(angle));
    int exponent = int(bits >> 23) - 127;
    uint mantissa = (bits & 0x007fffffu) | 0x00800000u;

    // |angle| = mantissa × 2^(exponent-23). The high fractional-turn word
    // starts at product bit 224 + 23 - 32 - exponent. Keep the next word and
    // its carry to resolve small Cartesian components close to a quadrant.
    int bit = 215 - exponent;
    uint middle = inverseTurnWord(bit - 32);
    uint lowProduct = middle * mantissa;
    uint low = lowProduct + productHigh(inverseTurnWord(bit - 64), mantissa);
    uint high = inverseTurnWord(bit) * mantissa + productHigh(middle, mantissa) + uint(low < lowProduct);
    vec2 wave = fractionalTurnPhasor(uvec2(low, high), 0.0);
    return vec2(wave.x, angle < 0.0 ? -wave.y : wave.y);
}

// Adding the two floats before range reduction would discard the correction.
vec2 phasePairPhasor(float high, float low) {
    vec2 v = radianPhasor(high);
    if (low == 0.0) return v;
    vec2 w = radianPhasor(low);
    return vec2(v.x*w.x - v.y*w.y, v.x*w.y + v.y*w.x);
}
`;
