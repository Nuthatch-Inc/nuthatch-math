import { invertDefinition } from '../../signals/operations/commonScalarDefinition.js';
import { complexReciprocalInto } from '../../signals/complexReciprocal.js';
import { SCALED_COMPLEX_GLSL, SMALL_COMPONENT_GLSL } from '../../gpuRuntime/scaledComplexGLSL.js';
import { COMPLEX_RECIPROCAL_GLSL } from '../../gpuRuntime/complexReciprocalGLSL.js';
/**
 * Invert2DOp - Complex reciprocal of a 2D signal
 *
 * GPU-based: 1/z = z̄/|z|² = (re/(re²+im²), -im/(re²+im²))
 * Zero values map to zero (avoids division by zero).
 */

import { drawUnaryTexture2D } from '../util/drawUnaryTexture2D.js';
import { POINTWISE_REGION_2D } from '../../gpuRuntime/pointwiseRegion2D.js';

// DANGEROUS ALTERNATIVE CODEPATH: GPU-resident Float32 implementation of the
// shared Float64 kernel used by 1D and mixed-domain arrays. Both paths are
// parity-audited; remove only if those backends share one compiled kernel.
export const FS_INVERT_2D = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_source;
${POINTWISE_REGION_2D}
out vec4 outColor;
${SCALED_COMPLEX_GLSL}
${SMALL_COMPONENT_GLSL}
${COMPLEX_RECIPROCAL_GLSL}

void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) {
        outColor = vec4(0.0);
        return;
    }

    vec4 src = texelFetch(u_source, data + u_inputOrigin, 0);
    uvec2 bits = floatBitsToUint(src.rg);
    uvec2 magnitude = bits & uvec2(0x7fffffffu);
    const uint infinity = 0x7f800000u;
    if (max(magnitude.x, magnitude.y) >= infinity) {
        bool infinite = any(equal(magnitude, uvec2(infinity)));
        // The conjugate reverses the imaginary sign, including signed zero.
        uvec2 zeros = (bits & uvec2(0x80000000u)) ^ uvec2(0u, 0x80000000u);
        uvec2 result;
        for (int i = 0; i < 2; ++i) {
            bool known = magnitude[i] <= infinity && (infinite || magnitude[i] == 0u);
            result[i] = known ? zeros[i] : 0x7fc00000u;
        }
        outColor = vec4(uintBitsToFloat(result), 0.0, 1.0);
        return;
    }
    vec2 result = max(magnitude.x, magnitude.y) == 0u ? vec2(0.0) : finiteReciprocal(src.rg, magnitude);
    outColor = vec4(result, 0.0, 1.0);
}
`;

export class Invert2DOp {
  constructor(params = {}) {
    this.params = {};
  }

  execute(inputAcc, outputAcc) {
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_INVERT_2D);
  }

  // DANGEROUS ALTERNATIVE CODEPATH: mixed-domain batching requires an array
  // adapter. Delegate to the audited 1D kernel; remove with that executor path.
  executeOpenCV(realIn, imagIn, rows, cols) {
    const N = rows * cols;
    const real = new Float64Array(N);
    const imag = new Float64Array(N);
    complexReciprocalInto(realIn, imagIn, real, imag);
    return { real, imag };
  }

  getParams() { return {}; }
  setParams() {}

  static getOutputIsRealOnly(input) {
    return input?.isRealOnly === true;
  }

  static getOutputIsImagOnly(input) {
    return input?.isImagOnly === true;
  }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'invert',
      name: 'Invert',
      symbol: '1/f',
      description: 'Take the reciprocal of each nonzero value and leave zeros unchanged.',
      category: 'Math',
      ...invertDefinition,
      parameters: [],
    };
  }
}
