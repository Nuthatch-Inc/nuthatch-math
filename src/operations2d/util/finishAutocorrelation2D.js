import { POINTWISE_REGION_2D, setPointwiseRegions2D } from '../../gpuRuntime/pointwiseRegion2D.js';
import { drawUnaryTexture2D } from './drawUnaryTexture2D.js';
import { circularShifts } from './circularShifts2D.js';
import { MAGNITUDE_CUTOFF_GLSL, setThresholdCutoff } from './thresholdCutoff.js';

// Both normalized comparisons of a field with itself divide by its energy.
// Use the same computed zero lag for every coefficient, after any folding.
// The origin of a nonzero field is exactly one, even at a Threshold of 1.
const FS_AUTOCORRELATION = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_source;
uniform ivec2 u_origin;
uniform bool u_coefficient;
uniform float u_scale;
uniform highp sampler2D u_shifts;
uniform bool u_hasShifts;
${POINTWISE_REGION_2D}
${MAGNITUDE_CUTOFF_GLSL}
out vec4 outColor;
vec2 preserveMatches(ivec2 lag, vec2 z) {
    if (all(equal(lag, ivec2(0)))) return vec2(1.0, 0.0);
    if (u_logicalSize.y > u_logicalSize.x) lag = lag.yx;
    const vec2 phases[4] = vec2[4](vec2(1, 0), vec2(0, 1), vec2(-1, 0), vec2(0, -1));
    for (int turn = 0; u_hasShifts && turn < 4; ++turn) {
        ivec2 match = ivec2(texelFetch(u_shifts, ivec2(lag.y, turn), 0).rg);
        if (match.y > 0 && lag.x % match.y == match.x) return phases[turn];
    }
    // Round a distinct shift inside the unit circle, even if the nearest
    // Float32 coefficient would count as an exact match at Threshold 1.
    if (any(isnan(z)) || any(isinf(z))) return z;
    float limit = uintBitsToFloat(0x3f7fffffu);
    z = clamp(z, vec2(-limit), vec2(limit));
    if (passesMagnitude(z)) z *= (1.0 - 4.0 * exp2(-23.0)) / length(z);
    return z;
}
void main() {
    ivec2 p = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, u_logicalSize))) {
        outColor = vec4(0.0); return;
    }
    vec2 z = texelFetch(u_source, p + u_inputOrigin, 0).rg;
    if (u_coefficient) {
        float energy = texelFetch(u_source, u_origin + u_inputOrigin, 0).r;
        z = energy == 0.0 ? vec2(0.0) : z / energy;
        if (energy > 0.0) z = preserveMatches((p + u_logicalSize - u_origin) % u_logicalSize, z);
    } else {
        z *= u_scale;
    }
    // R(-lag) = conj(R(lag)). This includes Nyquist on either even axis.
    if (all(equal((2 * u_origin - p + u_logicalSize) % u_logicalSize, p))) z.y = 0.0;
    outColor = vec4(z, 0.0, 1.0);
}`;

export function finishAutocorrelation2D(source, output, origin, field, { scale = 1, uniquePeak } = {}) {
  // A unit match permutes absolute real and imaginary components. No
  // nonzero translation can carry a unique maximum pixel onto itself.
  const checkShifts = field && !uniquePeak;
  const shifts = checkShifts && circularShifts(field);
  if (checkShifts && !shifts) return false;
  const ok = drawUnaryTexture2D(source, output, FS_AUTOCORRELATION, (gl, program) => {
    setPointwiseRegions2D(gl, program, source, output);
    gl.uniform2i(program.locs.u_origin, origin.x, origin.y);
    gl.uniform1i(program.locs.u_coefficient, field ? 1 : 0);
    gl.uniform1i(program.locs.u_hasShifts, shifts ? 1 : 0);
    gl.uniform1i(program.locs.u_shifts, shifts ? 1 : 0);
    if (shifts) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, shifts);
      gl.activeTexture(gl.TEXTURE0);
    }
    if (field) setThresholdCutoff(gl, program.locs, 1, true);
    gl.uniform1f(program.locs.u_scale, scale);
  });
  if (ok) output._op2dSliceCoordinateMode = 'display';
  return ok;
}
