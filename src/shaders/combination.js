import { RADIAN_PHASOR_GLSL } from './trigonometry.js';
import { PHASE_PRODUCT_GLSL } from './phaseProduct.js';
import { POINTWISE_REGION_2D } from '../gpuRuntime/pointwiseRegion2D.js';
import { COMPLEX_REPRESENTATIONS_GLSL } from '../gpuRuntime/complexRepresentationsGLSL.js';
/**
 * Combination and Conversion Shaders
 *
 * Shaders for combining multiple accumulated signals and converting between
 * complex representations (real/imag <-> mag/phase).
 *
 * Binary operations: add, subtract, multiply, divide
 * Complex operations: complex arithmetic on R=real, G=imag textures
 * Conversions: real/imag to mag/phase and vice versa
 */

// Upload programs use screen-order UVs. Resident programs use the same
// logical sample on both grids, even with different presentation margins.
const BINARY_INPUTS = `
precision highp float;
precision highp int;
uniform highp sampler2D u_texA;
uniform highp sampler2D u_texB;
uniform int u_operation;
uniform bool u_resident;
${POINTWISE_REGION_2D}
in vec2 v_uv;
out vec4 outColor;

bool readOperands(out vec4 a, out vec4 b) {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) return false;
    if (u_resident) {
        a = texelFetch(u_texA, data + u_inputOrigin, 0);
        b = texelFetch(u_texB, data + u_inputOriginB, 0);
    } else {
        a = texture(u_texA, v_uv);
        b = texture(u_texB, v_uv);
    }
    return true;
}
`;

export const FS_COMBINE = `#version 300 es
${BINARY_INPUTS}
uniform bool u_scalarOutput; // Scalar CPU uploads broadcast R to the selected channel
uniform int u_phaseOperands; // 1 = phase calculation, 2/4 = left/right carry low radians
${PHASE_PRODUCT_GLSL}

float divideScalar(float numerator, float denominator) {
    if (denominator == 0.0) return 0.0;
    // Some GPUs implement division through a reciprocal and flush subnormal
    // reciprocals to zero. Quartering keeps 1/denominator in the normal range.
    if (abs(denominator) > 8.0e37) {
        numerator *= 0.25;
        denominator *= 0.25;
    }
    return numerator / denominator;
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
    float change = sign(a) * (float(diff) / 8388608.0) * uintBitsToFloat(e << 23u);
    return vec2(s, b - change);
}

vec2 combinePhase(vec2 a, vec2 b) {
    if (u_operation == 2 || u_operation == 3) {
        if (u_operation == 3) b = -b;
        vec2 s = phaseSum(a.x, b.x);
        return phaseSum(s.x, s.y + (a.y + b.y));
    }
    if (u_operation == 4) {
        vec2 p = phaseProduct(a, b);
        return phaseSum(p.x, p.y);
    }
    if (u_operation == 5) {
        if (b.x == 0.0) return vec2(0.0);
        float q = divideScalar(a.x, b.x);
        vec2 p = phaseProduct(vec2(q, 0.0), b);
        return phaseSum(q, divideScalar((a.x - p.x) + (a.y - p.y), b.x));
    }
    return a;
}

void main() {
    vec4 valA, valB;
    if (!readOperands(valA, valB)) {
        outColor = vec4(0.0);
        return;
    }

    if (u_phaseOperands != 0) {
        vec2 a = vec2(valA.r, (u_phaseOperands & 2) != 0 ? valA.g : 0.0);
        vec2 b = vec2(valB.r, (u_phaseOperands & 4) != 0 ? valB.g : 0.0);
        outColor = vec4(combinePhase(a, b), 0.0, 1.0);
        return;
    }
    vec4 result;

    // Operation codes match tokens.js: 0=COPY, 2=ADD, 3=SUBTRACT, 4=MULTIPLY, 5=DIVIDE
    if (u_operation == 0) {
        // COPY/passthrough - just output texA
        result = valA;
    } else if (u_operation == 2) {
        // ADD
        result = valA + valB;
    } else if (u_operation == 3) {
        // SUBTRACT: A - B
        result = valA - valB;
    } else if (u_operation == 4) {
        // MULTIPLY
        result = valA * valB;
    } else if (u_operation == 5) {
        // DIVIDE: A / B (with protection against div by zero)
        result = vec4(
            divideScalar(valA.r, valB.r),
            divideScalar(valA.g, valB.g),
            divideScalar(valA.b, valB.b),
            1.0
        );
    } else {
        // Unknown operation - passthrough
        result = valA;
    }

    outColor = u_scalarOutput ? vec4(result.rrr, 1.0) : result;
}
`;

// Scalar uploads arrive as R32F. Replicate R so the write mask can also
// put that value into the imaginary component.
export const FS_COPY_CHANNEL = `#version 300 es
precision highp float;
uniform highp sampler2D u_source;
in vec2 v_uv;
out vec4 outColor;
void main() {
    outColor = vec4(texture(u_source, v_uv).rrr, 1.0);
}
`;

/**
 * Complex Combine Shader: applies binary operations using complex arithmetic
 * R channel = real part, G channel = imaginary part
 * (a + bi) op (c + di) where a=texA.r, b=texA.g, c=texB.r, d=texB.g
 *
 * Operations:
 * - ADD: (a+c) + (b+d)i
 * - SUBTRACT: (a-c) + (b-d)i
 * - MULTIPLY: (ac-bd) + (ad+bc)i
 * - DIVIDE: ((ac+bd) + (bc-ad)i) / (c²+d²)
 */
export const FS_COMBINE_COMPLEX = `#version 300 es
${BINARY_INPUTS}

void main() {
    vec4 valA, valB;
    if (!readOperands(valA, valB)) {
        outColor = vec4(0.0);
        return;
    }

    // Extract real and imaginary parts
    float a = valA.r; // real part of A
    float b = valA.g; // imag part of A
    float c = valB.r; // real part of B
    float d = valB.g; // imag part of B

    float realPart;
    float imagPart;

    // Operation codes match tokens.js: 0=COPY, 2=ADD, 3=SUBTRACT, 4=MULTIPLY, 5=DIVIDE
    if (u_operation == 0) {
        // COPY/passthrough - just output texA
        realPart = a;
        imagPart = b;
    } else if (u_operation == 2) {
        // Complex ADD: (a + bi) + (c + di) = (a+c) + (b+d)i
        realPart = a + c;
        imagPart = b + d;
    } else if (u_operation == 3) {
        // Complex SUBTRACT: (a + bi) - (c + di) = (a-c) + (b-d)i
        realPart = a - c;
        imagPart = b - d;
    } else if (u_operation == 4) {
        // Complex MULTIPLY: (a + bi) * (c + di) = (ac - bd) + (ad + bc)i
        realPart = a * c - b * d;
        imagPart = a * d + b * c;
    } else if (u_operation == 5) {
        // Scale before squaring: small/large finite operands must retain their
        // quotient. Only an exactly zero denominator follows the zero policy.
        float scale = max(abs(c), abs(d));
        if (scale != 0.0) {
            // Keep the reciprocal used by GPU division normal at Float32's
            // upper end. All operands receive the same exact binary scaling.
            if (scale > 8.0e37) {
                a *= 0.25;
                b *= 0.25;
                c *= 0.25;
                d *= 0.25;
                scale *= 0.25;
            }
            vec2 denominator = vec2(c, d) / scale;
            vec2 weights = denominator / dot(denominator, denominator);
            // Reduce before dividing by a small scale, so an intermediate
            // quotient cannot overflow when the final components are finite.
            vec2 numerator = vec2(a, b);
            if (scale >= 1.0) numerator /= scale;
            realPart = dot(numerator, weights);
            imagPart = dot(numerator, vec2(-weights.y, weights.x));
            if (scale < 1.0) {
                realPart /= scale;
                imagPart /= scale;
            }
        } else {
            realPart = 0.0;
            imagPart = 0.0;
        }
    } else {
        // Unknown operation - passthrough
        realPart = a;
        imagPart = b;
    }

    // Output: R = real, G = imag, B = 0, A = 1
    outColor = vec4(realPart, imagPart, 0.0, 1.0);
}
`;

/**
 * Magnitude/Phase Compute Shader: computes magnitude and phase from real+imag data
 *
 * Input: Source accumulator with R=real, G=imaginary
 * Output: R=magnitude, G=phase (radians in [-π, π])
 * Formula: magnitude = sqrt(real² + imag²), phase = atan2(imag, real)
 */
export const FS_MAG_PHASE = `#version 300 es
precision highp float;
uniform sampler2D u_source;   // Source texture with R=real, G=imag
${POINTWISE_REGION_2D}
out vec4 outColor;
${COMPLEX_REPRESENTATIONS_GLSL}

void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    // Sample source texture
    vec4 src = texelFetch(u_source, data + u_inputOrigin, 0);
    float real = src.r;
    float imag = src.g;

    // Check if outside data bounds
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    float magnitude = complexMagnitude(vec2(real, imag));

    // Compute phase: atan2(imag, real), returns [-π, π]
    // GLSL atan(0, 0) is undefined; zero has phase zero in our signal model.
    float phase = complexPhase(vec2(real, imag));

    // Output: R = magnitude, G = phase
    outColor = vec4(magnitude, phase, 0.0, 1.0);
}
`;

/**
 * Write Cartesian samples from a real plane, two separate planes, or
 * packed red/green. Use the same signed-radius conversion for a packed
 * upload and for resident magnitude and phase textures.
 */
export const FS_REAL_IMAG = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_source;
uniform highp sampler2D u_second;
uniform bool u_split;
uniform bool u_polar;
uniform bool u_phaseTail;
uniform bool u_realOnly;
uniform int u_copyLane; // 0 = pair, 1 = real, 2 = imaginary
${POINTWISE_REGION_2D}
${RADIAN_PHASOR_GLSL}
out vec4 outColor;

void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) {
        outColor = vec4(0.0);
        return;
    }
    vec3 first = texelFetch(u_source, data + u_inputOrigin, 0).rgb;
    vec2 pair = first.rg;
    if (u_copyLane != 0) {
        outColor = vec4(vec3(u_copyLane == 2 ? pair.y : pair.x), 1.0);
        return;
    }
    // A separate phase plane stores high and low radians in RG. A packed
    // upload stores magnitude first, followed by the same pair in GB.
    vec2 phase = u_split ? texelFetch(u_second, data + u_inputOriginB, 0).rg : first.gb;
    pair.y = phase.x;
    float rest = u_phaseTail ? phase.y : 0.0;
    if (u_polar) pair = pair.x * phasePairPhasor(phase.x, rest);
    else if (u_realOnly) pair.y = 0.0;
    outColor = vec4(pair, u_polar || u_realOnly ? 0.0 : rest, 1.0);
}
`;
