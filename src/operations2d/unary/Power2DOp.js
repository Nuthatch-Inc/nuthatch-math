import { powerDefinition, powerParameterError } from '../../signals/operations/commonScalarDefinition.js';
import { EXPONENTIAL_COMPONENT_GLSL } from '../../gpuRuntime/exponentialComponentGLSL.js';
import { LOG_SCALED_COMPLEX_MAGNITUDE_GLSL } from '../../gpuRuntime/logComplexMagnitudeGLSL.js';
import { BOUNDED_RADIAN_PHASOR_GLSL, RADIAN_PHASOR_GLSL } from '../../shaders/trigonometry.js';
/**
 * Power2DOp - Raise 2D complex signal to a real power
 *
 * GPU-based: z^n using polar form
 * z^n = |z|^n · (cos(n·arg) + i·sin(n·arg))
 *
 * For n=0: output = 1 everywhere
 * For n<0: z^n = 1/z^|n| (uses polar form, works for all z≠0)
 */

import { COMPLEX_SQUARE_GLSL } from '../../gpuRuntime/complexSquareGLSL.js';
import { COMPLEX_RECIPROCAL_GLSL } from '../../gpuRuntime/complexReciprocalGLSL.js';
import { SCALED_COMPLEX_GLSL, SMALL_COMPONENT_GLSL } from '../../gpuRuntime/scaledComplexGLSL.js';
import { complexPowerInto } from '../../signals/complexPower.js';
import { PRINCIPAL_SQUARE_ROOT_GLSL } from '../../gpuRuntime/principalSquareRootGLSL.js';
import { drawUnaryTexture2D } from '../util/drawUnaryTexture2D.js';
import { POINTWISE_REGION_2D, setPointwiseRegions2D } from '../../gpuRuntime/pointwiseRegion2D.js';

const reciprocalMode = 4, belowHalfMode = 5, aboveHalfMode = 6, cubeMode = 7;
const exactPowerModes = new Map([[0, 0], [1, 1], [.5, 2], [2, 3], [-1, reciprocalMode], [3, cubeMode]]);
function powerMode(n) {
  if (n > 0 && n < 1 && n !== .5) return n < .5 ? belowHalfMode : aboveHalfMode;
  return exactPowerModes.get(n) ?? -1;
}

// DANGEROUS ALTERNATIVE CODEPATH: GPU-resident Float32 implementation of the
// shared Float64 kernel used by 1D and mixed-domain arrays. Both paths are
// parity-audited; remove only if those backends share one compiled kernel.
const powerShader = fullRange => `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_source;
uniform float u_n;
uniform bool u_integer;
uniform vec2 u_octantOrder;
uniform int u_special;
${POINTWISE_REGION_2D}
out vec4 outColor;
${SCALED_COMPLEX_GLSL}
${SMALL_COMPONENT_GLSL}
${COMPLEX_RECIPROCAL_GLSL}
${PRINCIPAL_SQUARE_ROOT_GLSL}
${COMPLEX_SQUARE_GLSL}
${EXPONENTIAL_COMPONENT_GLSL}
${LOG_SCALED_COMPLEX_MAGNITUDE_GLSL}
${fullRange ? RADIAN_PHASOR_GLSL : BOUNDED_RADIAN_PHASOR_GLSL}

// As in complexPowerInto, use (2x−3y)²−3(2y−x)² to avoid subtracting
// two rounded, nearly equal squares. Each step more than halves y on
// a common binary grid. At most 24 steps are possible in Float32.
float cubeComponent(float a, float b) {
    if (a == 0.0) return 0.0;
    float x = abs(a), y = abs(b);
    bool large = max(x, y) > uintBitsToFloat(189u << 23u); // 2^62
    if (large) {
        x *= uintBitsToFloat(59u << 23u); // 2^-68
        y *= uintBitsToFloat(59u << 23u);
        a *= uintBitsToFloat(195u << 23u);
    }
    for (int k = 0; k < 24; ++k) {
        if (!(x > 1.5 * y && x < 2.0 * y)) break;
        float nextY = 2.0 * y - x;
        // x > y. Keep the exact first subtraction separate on GPUs
        // that would otherwise round a reassociation to 2x − 3y.
        x = abs(x - y) - nextY;
        y = nextY;
    }
    float value = a * (x*x - 3.0 * (y*y));
    return large ? value * uintBitsToFloat(195u << 23u) : value;
}

// At a quadrant boundary, the rounding error of atan can reverse the
// sign of the next principal square root. Recover the direction from the
// two input significands. The magnitude keeps its usual scaled calculation.
ivec2 multiplyDigit(ivec2 a, ivec2 b) {
    return ivec2(a.x*b.x - a.y*b.y, a.x*b.y + a.y*b.x);
}

vec2 integerPowerDirection(vec2 z, uvec2 bits, int n) {
    // With |n| <= 32 the first nonzero crossing has slope at least
    // tan(pi/64). The two normal exponents differ by at most five.
    ivec2 e = ivec2(bits >> 23u);
    ivec2 m = ivec2((bits & 0x7fffffu) | 0x800000u) << (5 + e - max(e.x, e.y));
    if (z.x < 0.0) m.x = -m.x;
    if (z.y < 0.0) m.y = -m.y;
    // Express m/2^30 in two balanced base-2^15 digits. Each component
    // of a digit is at most 2^14, so four products and a carry fit int.
    ivec2 hi = (m + 16384) >> 15;
    ivec2 lo = m - hi * 32768;
    ivec2 d[9];
    for (int j = 0; j < 6; ++j) d[j] = ivec2(0);
    d[6] = lo;
    d[7] = hi;
    d[8] = ivec2(0);
    // The rescaled input magnitude lies in [1/4, sqrt(1/2)). Even after
    // 32 products the 120-bit fraction retains over 50 significant bits.
    for (int k = 1; k < abs(n); ++k) {
        // Multiply by lo + 32768*hi, then drop the two low digits.
        ivec2 carry = ivec2(0), previous = ivec2(0);
        for (int j = 0; j <= 8; ++j) {
            ivec2 digit = d[j];
            ivec2 sum = multiplyDigit(digit, lo) + multiplyDigit(previous, hi) + carry;
            carry = (sum + 16384) >> 15;
            if (j >= 2) d[j-2] = sum - carry * 32768;
            previous = digit;
        }
        d[7] = carry;
    }
    vec2 value = vec2(0.0);
    for (int j = 0; j < 8; ++j) value = vec2(d[j]) + value / 32768.0;
    if (n < 0) value.y = -value.y;
    return normalize(value);
}

float powerAngleOffset(float t) {
    // Below 2^-12, |atan(t) - t| < |t|³/3 is less than half a
    // Float32 step. A one-step atan error here can become visible
    // after multiplication by a large exponent.
    return abs(t) <= 0.000244140625 ? t : atan(t);
}

void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) {
        outColor = vec4(0.0);
        return;
    }

    vec4 src = texelFetch(u_source, data + u_inputOrigin, 0);

    if (u_special == 0) {
        outColor = vec4(1.0, 0.0, 0.0, 1.0);
        return;
    }

    if (u_special == 1) { outColor = vec4(src.rg, 0.0, 1.0); return; }
    if (u_special == 2) { outColor = vec4(principalSquareRoot(src.rg), 0.0, 1.0); return; }
    if (u_special == 3) { outColor = vec4(complexSquare(src.rg), 0.0, 1.0); return; }
    highp uvec2 bits = floatBitsToUint(src.rg) & 0x7fffffffu;
    if (max(bits.x, bits.y) > 0x7f800000u) {
        // Match complexPowerInto before max(), pow() or a zero comparison can lose NaN.
        float missing = uintBitsToFloat(0x7fc00000u);
        bool even = mod(u_octantOrder.x, 2.0) == 0.0;
        float re = bits.x == 0u && u_integer && !even && u_n > 0.0 ? 0.0 : missing;
        float im = u_integer && (bits.y == 0u || (bits.x == 0u && even)) ? 0.0 : missing;
        outColor = vec4(re, im, 0.0, 1.0);
        return;
    }
    if (max(bits.x, bits.y) == 0x7f800000u) {
        uvec2 signs = floatBitsToUint(src.rg) & uvec2(0x80000000u);
        if (u_special == ${reciprocalMode}) {
            outColor = vec4(uintBitsToFloat(signs ^ uvec2(0u, 0x80000000u)), 0.0, 1.0);
            return;
        }
        if ((u_special == ${belowHalfMode} || u_special == ${aboveHalfMode}) && min(bits.x, bits.y) < 0x7f800000u) {
            float infinity = uintBitsToFloat(0x7f800000u);
            bool realUnbounded = bits.x == 0x7f800000u;
            if (realUnbounded && signs.x == 0u) {
                outColor = vec4(infinity, uintBitsToFloat(signs.y), 0.0, 1.0);
            } else {
                // The exact negative real axis takes +pi, including imaginary -0.
                float re = realUnbounded && u_special == ${aboveHalfMode} ? -infinity : infinity;
                float im = signs.y != 0u && bits.y != 0u ? -infinity : infinity;
                outColor = vec4(re, im, 0.0, 1.0);
            }
            return;
        }
    } else if (u_special == ${reciprocalMode} && max(bits.x, bits.y) != 0u) {
        outColor = vec4(finiteReciprocal(src.rg, bits), 0.0, 1.0);
        return;
    } else if (u_special == ${cubeMode}) {
        outColor = vec4(cubeComponent(src.r, src.g), cubeComponent(-src.g, src.r), 0.0, 1.0);
        return;
    }
    float scale = max(abs(src.r), abs(src.g));
    if (scale == 0.0) {
        // A singularity marker, not a finite substitute for 0^negative.
        outColor = vec4(u_n > 0.0 ? 0.0 : uintBitsToFloat(0x7f800000u), 0.0, 0.0, 1.0);
        return;
    }
    // A subnormal offset from a unit axis can rotate through a radian
    // after multiplication by n. Keep the offset normal through the axis
    // tests. Even at the largest exponent the radius rounds to one.
    bool liftOffset = scale == 1.0 && subnormalComponent(min(bits.x, bits.y));
    if (liftOffset) {
        if (bits.x < bits.y) src.r = scaleUp32(src.r);
        else src.g = scaleUp32(src.g);
    }
    bool integerPower = u_integer;
    if (src.g == 0.0 && (src.r >= 0.0 || integerPower)) {
        float value = pow(abs(src.r), u_n);
        if (src.r < 0.0 && mod(u_octantOrder.x, 2.0) != 0.0) value = -value;
        outColor = vec4(value, 0.0, 0.0, 1.0);
        return;
    }
    if (src.r == 0.0 && integerPower) {
        float quadrant = mod(u_octantOrder.x * sign(src.g), 4.0);
        float magnitude = pow(abs(src.g), u_n);
        outColor = vec4(quadrant == 0.0 ? magnitude : quadrant == 2.0 ? -magnitude : 0.0,
                        quadrant == 1.0 ? magnitude : quadrant == 3.0 ? -magnitude : 0.0, 0.0, 1.0);
        return;
    }
    vec2 normalized = scale == 1.0 ? src.rg : scaleComplex(src.rg, scale);
    float logPower = liftOffset ? 0.0 : ${fullRange
      ? 'weightedLogMagnitude(src.rg, scale, normalized, u_n, false)'
      : 'u_n * logScaledComplexMagnitude(src.rg, scale, normalized)'};
    float powMag = exp(logPower);
    if (bits.x == bits.y && integerPower && mod(u_octantOrder.x, 2.0) == 0.0 &&
        scale >= 1.0842021724855044e-19 && scale <= 9.223372036854776e18) {
        // Keep exact powers of two. Near unit magnitude a rounded
        // square loses the displacement resolved by logScaledComplexMagnitude.
        float squared = (2.0*scale)*scale;
        if (abs(squared - 1.0) >= 0.125) powMag = pow(squared, 0.5*u_n);
    }

    // Use the same local argument as complexPowerInto. Keep the difference
    // between nearly equal components before normalizing either of them.
    vec2 p = abs(normalized);
    float octant;
    float offset;
    if (p.y < 0.5) {
        octant = 0.0;
        offset = powerAngleOffset(p.y);
    } else if (p.x < 0.5) {
        octant = 2.0;
        offset = -powerAngleOffset(p.x);
    } else {
        octant = 1.0;
        float diff = scaleComplex(vec2(abs(src.g)-abs(src.r), scale), scale).x;
        offset = powerAngleOffset(diff/(p.x + p.y));
    }
    if (src.r < 0.0) { octant = 4.0 - octant; offset = -offset; }
    if (src.g < 0.0) { octant = -octant; offset = -offset; }
    float turns = 0.5 * octant * u_octantOrder.x;
    int quadrant = int(floor(turns + 0.5));
    float fraction = (turns - float(quadrant)) + 0.5 * octant * u_octantOrder.y;
    if ((min(bits.x, bits.y) == 0u || bits.x == bits.y) &&
        u_octantOrder.y == 0.0 && abs(fraction) == 0.5) {
        // Preserve equal components on exact diagonal rays. Independent
        // cos and sin rounding can flip the root of a later fourth power.
        float component = exp(logPower - 0.34657359027997265);
        vec2 diagonal = vec2(component, sign(fraction)*component);
        outColor = vec4(applyPhasorQuadrant(diagonal, quadrant), 0.0, 1.0);
        return;
    }
    float powArg = u_n * offset;
    if (liftOffset) {
        powArg = scaleDown32(powArg);
        if (fraction == 0.0 && abs(powArg) <= 0.000244140625) {
            outColor = vec4(applyPhasorQuadrant(vec2(1.0, powArg), quadrant), 0.0, 1.0);
            return;
        }
    }
    powArg += 1.5707963267948966 * fraction;
    if (fraction == 0.0 && min(p.x, p.y) < uintBitsToFloat(0x00800000u) &&
        min(bits.x, bits.y) >= 0x00800000u && max(bits.x, bits.y) < 0x7f800000u) {
        // Recover a subnormal or flushed input ratio before multiplying
        // by the radius. Both original components are normal floats.
        float orientation = (p.x > p.y ? 1.0 : -1.0) * sign(src.r) * sign(src.g) * sign(u_n);
        float logAngle = log(abs(u_n)) + log(min(abs(src.r),abs(src.g))) - log(scale);
        powArg = orientation * exp(logAngle);
        if (abs(powArg) < uintBitsToFloat(0x00800000u)) {
            vec2 local = vec2(exponentialComponent(logPower, 1.0, powMag), orientation * exp(logPower + logAngle));
            outColor = vec4(applyPhasorQuadrant(local, quadrant), 0.0, 1.0);
            return;
        }
    }
    // Independent native sin and cos can lose both radius and direction
    // at large arguments. Reduce the stored angle as a single phasor.
    vec2 phasor = ${fullRange ? 'radianPhasor' : 'boundedRadianPhasor'}(powArg);
    // Resolve only possible cancellation in the angle. Near a known
    // axis a small offset multiplied directly already has a reliable sign.
    if (integerPower && abs(u_n) <= 32.0 && (fraction != 0.0 || abs(powArg) > 0.7853982) &&
        min(abs(phasor.x), abs(phasor.y)) < 2.0e-6 * abs(u_n) &&
        min(bits.x, bits.y) >= 0x00800000u && max(bits.x, bits.y) < 0x7f800000u) {
        vec2 direction = integerPowerDirection(src.rg, bits, int(u_n));
        outColor = vec4(exponentialComponent(logPower, direction.x, powMag),
                        exponentialComponent(logPower, direction.y, powMag), 0.0, 1.0);
        return;
    }
    vec2 value = vec2(exponentialComponent(logPower, phasor.x, powMag), exponentialComponent(logPower, phasor.y, powMag));
    vec2 result = applyPhasorQuadrant(value, quadrant);
    if (powArg == 0.0 && value.y == 0.0) {
        if ((quadrant & 1) == 0) result.y = 0.0;
        else result.x = 0.0;
    }
    outColor = vec4(result, 0.0, 1.0);
}
`;

export const FS_POWER_2D = powerShader(true);
// The local offset is at most atan(1/2) and the residual octant contributes
// at most 3π/8. For |n| ≤ 4096 the bounded reducer is always sufficient.
// Omitting the unused wide reducer saves work on software WebGL.
const FS_BOUNDED_POWER_2D = powerShader(false);

function setPowerUniforms(gl, prog, input, output, params) {
  setPointwiseRegions2D(gl, prog, input, output);
  const n = params.n;
  gl.uniform1f(prog.locs.u_n, n);
  // Split before Float32 rounding so a nearby exponent stays distinct
  // from an exact axis or diagonal.
  const order = n % 8;
  const quarterStep = 0.25 * Math.round(4 * order);
  gl.uniform1i(prog.locs.u_integer, Number.isInteger(n));
  gl.uniform2f(prog.locs.u_octantOrder, quarterStep, order - quarterStep);
  gl.uniform1i(prog.locs.u_special, powerMode(n));
}

export class Power2DOp {
  constructor(params = {}) {
    this.params = { n: 2 };
    this.setParams(params);
  }

  execute(inputAcc, outputAcc) {
    const shader = Math.abs(this.params.n) <= 4096 ? FS_BOUNDED_POWER_2D : FS_POWER_2D;
    return drawUnaryTexture2D(inputAcc, outputAcc, shader, setPowerUniforms, this.params);
  }

  // DANGEROUS ALTERNATIVE CODEPATH: existing array adapter for OpenCV-domain
  // batching. This is not a separate drag/release definition; match GPU semantics.
  // Remove only when the mixed-domain executor no longer consumes this adapter.
  executeOpenCV(realIn, imagIn, rows, cols) {
    const N = rows * cols;
    const real = new Float64Array(N);
    const imag = new Float64Array(N);
    complexPowerInto(realIn, imagIn, this.params.n, real, imag);
    return { real, imag };
  }

  getParams() { return { ...this.params }; }

  static getParameterError(params) { return powerParameterError(params, true); }

  setParams(params) {
    const error = Power2DOp.getParameterError({ ...this.params, ...params });
    if (error) throw new RangeError(error);
    if (params.n !== undefined) this.params.n = params.n;
  }

  static getOutputIsRealOnly(input, params = {}) {
    const n = params.n ?? 2;
    if (n === 0) return true;
    if (input?.isImagOnly === true && Number.isInteger(n) && n % 2 === 0) return true;
    if (input?.isRealOnly !== true) return false;
    if (Number.isInteger(n)) return true;
    return Number.isFinite(input?.minVal) && input.minVal >= 0;
  }

  static getOutputIsImagOnly(input, params = {}) {
    const n = params.n ?? 2;
    return input?.isImagOnly === true && n > 0 && Number.isInteger(n) && n % 2 !== 0;
  }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'power',
      name: 'Power',
      symbol: 'f^n',
      description: 'Raise complex signal to power n (using polar form)',
      category: 'Transcendental',
      ...powerDefinition,
      parameters: [
        { name: 'n', displayName: 'Exponent', type: 'number', default: 2, step: 1 },
      ],
    };
  }
}
