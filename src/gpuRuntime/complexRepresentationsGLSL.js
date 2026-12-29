import { SCALED_COMPLEX_GLSL } from './scaledComplexGLSL.js';
import { NONFINITE_MAGNITUDE_GLSL } from './nonfiniteMagnitudeGLSL.js';

// DANGEROUS ALTERNATIVE CODEPATH: GPU counterpart of complexRepresentations.js.
// Keep already-resident 2D data on the GPU. Operators and display-channel
// preparation share these kernels instead of separate norm/argument formulas.
// Independent actual-GPU and Float64 cases: representation-2d-contract-audit.js.
// Remove the backend duplication only if kernels can be generated together.
export const COMPLEX_REPRESENTATIONS_GLSL = `${SCALED_COMPLEX_GLSL}
${NONFINITE_MAGNITUDE_GLSL}
float complexMagnitude(vec2 z) {
    highp uint special = nonfiniteMagnitudeBits(z);
    if (special != 0u) return uintBitsToFloat(special);
    // On either axis the exact norm is already in the texture. Avoid
    // x * length(x/x) losing bits on hardware with approximate reciprocals.
    highp uvec2 bits = floatBitsToUint(z) & 0x7fffffffu;
    float scale = uintBitsToFloat(max(bits.x, bits.y));
    if (min(bits.x, bits.y) == 0u) return scale;
    return scale * length(scaleComplex(z, scale));
}
float complexSquaredMagnitude(vec2 z) {
    return dot(z, z);
}
float complexPhaseFromDirection(vec2 z, vec2 direction) {
    highp uvec2 words = floatBitsToUint(z);
    highp uvec2 bits = words & 0x7fffffffu;
    highp uint largest = max(bits.x, bits.y);
    if (largest >= 0x7f800000u) {
        if (largest > 0x7f800000u) return uintBitsToFloat(0x7fc00000u);
        // atan2 retains the axis or diagonal indicated by infinite components.
        bool negativeReal = (words.x >> 31u) != 0u;
        float angle = negativeReal ? 3.141592653589793 : 0.0;
        if (bits.y == 0x7f800000u) angle = bits.x == 0x7f800000u
            ? (negativeReal ? 2.356194490192345 : 0.7853981633974483) : 1.570796326794897;
        return uintBitsToFloat(floatBitsToUint(angle) | (words.y & 0x80000000u));
    }
    if (direction.y == 0.0) {
        if (direction.x == 0.0) return 0.0;
        // atan can return +π on both sides of the negative real axis. Use
        // the original imaginary sign even if normalization rounded it to zero.
        float angle = direction.x < 0.0 ? 3.141592653589793 : 0.0;
        highp uint signBit = floatBitsToUint(z.y) & 0x80000000u;
        return uintBitsToFloat(floatBitsToUint(angle) | signBit);
    }
    if (direction.x == 0.0) return sign(direction.y) * 1.570796326794897;
    return atan(direction.y, direction.x);
}
float complexPhase(vec2 z) {
    float scale = max(abs(z.x), abs(z.y));
    return complexPhaseFromDirection(z, scale == 0.0 ? vec2(0.0) : scaleComplex(z, scale));
}
`;
