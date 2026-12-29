import { SCALED_COMPLEX_GLSL } from '../../gpuRuntime/scaledComplexGLSL.js';
import { SignumOp } from '../../signals/operations/unary/SignumOp.js';
import { signDefinition, SIGN_MODE_PARAMETER, signMode } from '../../signals/operations/signDefinitions.js';
/**
 * Signum2DOp - Selectable sign convention on a 2D signal
 *
 * One GPU program: component polarity or a phase-preserving unit phasor.
 */

import { drawUnaryTexture2D } from '../util/drawUnaryTexture2D.js';
import { POINTWISE_REGION_2D, setPointwiseRegions2D } from '../../gpuRuntime/pointwiseRegion2D.js';

export const FS_SIGNUM_2D = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_source;
uniform int u_unitMode;
${POINTWISE_REGION_2D}
out vec4 outColor;
${SCALED_COMPLEX_GLSL}

void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) {
        outColor = vec4(0.0);
        return;
    }

    vec4 src = texelFetch(u_source, data + u_inputOrigin, 0);
    vec2 result;
    uvec2 bits = floatBitsToUint(src.rg);
    uvec2 absBits = bits & uvec2(0x7fffffffu);
    uvec2 signs = bits & uvec2(0x80000000u);
    const uint infinity = 0x7f800000u;
    if (u_unitMode == 0) {
        // Keep zero signs and NaNs; every other component takes its signed unit value.
        bvec2 nonzero = bvec2(absBits.x > 0u && absBits.x <= infinity,
                              absBits.y > 0u && absBits.y <= infinity);
        result = mix(src.rg, uintBitsToFloat(signs | uvec2(0x3f800000u)), nonzero);
    } else if (max(absBits.x, absBits.y) >= infinity) {
        if (max(absBits.x, absBits.y) > infinity || all(equal(absBits, uvec2(infinity)))) {
            result = vec2(uintBitsToFloat(0x7fc00000u));
        } else {
            result = mix(uintBitsToFloat(signs), uintBitsToFloat(signs | uvec2(0x3f800000u)),
                         equal(absBits, uvec2(infinity)));
        }
    } else {
        float scale = max(abs(src.r), abs(src.g));
        vec2 scaled = scale > 0.0 ? scaleComplex(src.rg, scale) : vec2(0.0);
        result = scale == 0.0 ? vec2(0.0) : scaled / length(scaled);
    }
    outColor = vec4(result, 0.0, 1.0);
}
`;

function setSignumUniforms(gl, prog, input, output, params) {
  setPointwiseRegions2D(gl, prog, input, output);
  gl.uniform1i(prog.locs.u_unitMode, params.mode === 'unit' ? 1 : 0);
}

export class Signum2DOp {
  constructor(params = {}) {
    this.params = { mode: signMode(params.mode) };
  }

  execute(inputAcc, outputAcc) {
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_SIGNUM_2D, setSignumUniforms, this.params);
  }

  // DANGEROUS ALTERNATIVE CODEPATH: existing mixed array-domain chains avoid
  // transfers between neighboring array operations. Reuse the audited 1D
  // operation; the normal image path remains GPU. Remove this adapter if array
  // segments are removed. GPU/array/caller parity: sign-operations audit fixture.
  executeOpenCV(realIn, imagIn, rows, cols) {
    if (realIn.length !== rows * cols || imagIn.length !== rows * cols) {
      throw new Error('Pointwise 2D channels must match rows × columns.');
    }
    const { real, imag } = new SignumOp(this.params).execute({ real: realIn, imag: imagIn });
    return { real, imag };
  }

  getParams() { return { ...this.params }; }
  setParams(params) { this.params = { mode: signMode(params.mode === undefined ? this.params.mode : params.mode) }; }
  static getParameterError(params) { try { signMode(params.mode); return null; } catch (error) { return error.message; } }

  static getOutputRange() {
    return { minVal: -1, maxVal: 1 };
  }

  static getOutputIsRealOnly(input) {
    return input?.isRealOnly === true;
  }

  static getOutputIsImagOnly(input) {
    return input?.isImagOnly === true;
  }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'sgn',
      name: 'Sign',
      symbol: 'sgn',
      description: 'Keep component polarity or normalize each complex sample to a unit phasor.',
      category: 'Math',
      mathDefinition: signDefinition(),
      getMathDefinition: signDefinition,
      parameters: [SIGN_MODE_PARAMETER],
    };
  }
}
