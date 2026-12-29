/**
 * Divide2DOp - Divide two 2D signals on GPU
 *
 * Uses complex division: (a + bi) / (c + di) = [(ac + bd) + (bc - ad)i] / (c² + d²)
 * R channel = real, G channel = imaginary
 *
 * Includes epsilon protection to prevent division by zero.
 *
 * NOTE: Uses VS_QUAD_PASSTHROUGH (no Y-flip) because this is a texture-to-texture
 * operation. Accepted framebuffer orientation is preserved through presentation.
 */

import { BINARY_PRODUCT_GLSL } from '../util/complexArithmeticGLSL.js';
import { drawPointwiseBinary2D } from '../util/textureDraw2D.js';
import { POINTWISE_REGION_2D } from '../../gpuRuntime/pointwiseRegion2D.js';
import { validateDivisionEpsilon } from '../../signals/operations/validateDivisionEpsilon.js';
import { binaryExponent } from '../../math/binaryParts.js';

/**
 * Divide fragment shader - complex divides two textures
 */
export const FS_DIVIDE_2D = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_texA;     // First operand / numerator (R=real, G=imag)
uniform highp sampler2D u_texB;     // Second operand / denominator (R=real, G=imag)
uniform float u_epsilon;
uniform vec2 u_epsilonParts;
${POINTWISE_REGION_2D}
${BINARY_PRODUCT_GLSL}
out vec4 outColor;

void main() {
    // Check if outside data bounds
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) {
        outColor = vec4(0.0);
        return;
    }

    vec4 valA = texelFetch(u_texA, data + u_inputOrigin, 0);
    vec4 valB = texelFetch(u_texB, data + u_inputOriginB, 0);

    // Check the stored bits before any arithmetic. A missing channel
    // and a measured zero need different treatment.
    uvec4 bits = floatBitsToUint(vec4(valA.rg, valB.rg)) & 0x7fffffffu;
    bvec4 zero = equal(bits, uvec4(0u));
    if (all(zero.xy) || all(zero.zw)) {
        outColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
    }

    bvec4 invalid = greaterThanEqual(bits, uvec4(0x7f800000u));
    float missing = uintBitsToFloat(0x7fc00000u);
    bvec2 unavailable = bvec2(false);
    if (any(invalid)) {
        if (!any(invalid.zw) && zero.z != zero.w) {
            // A finite axis divisor still measures one coordinate.
            unavailable = zero.w ? invalid.xy : invalid.yx;
            if (invalid.x) { valA.r = 0.0; bits.x = 0u; }
            if (invalid.y) { valA.g = 0.0; bits.y = 0u; }
        } else {
            bool realZero = (zero.x || zero.z) && (zero.y || zero.w);
            bool imagZero = (zero.y || zero.z) && (zero.x || zero.w);
            outColor = vec4(realZero ? 0.0 : missing, imagZero ? 0.0 : missing, 0.0, 1.0);
            return;
        }
    }
    vec2 result = finiteProduct(valA.rg, valB.rg, bits, u_epsilon, u_epsilonParts);
    if (unavailable.x) result.x = missing;
    if (unavailable.y) result.y = missing;
    outColor = vec4(result, 0.0, 1.0);
}
`;

function setDivisionUniforms(gl, locs, params) {
  // Only the direct path uses the scalar, up to exponents of 55.
  // The scaled path uses the original positive floor over its entire range.
  gl.uniform1f(locs.u_epsilon, Math.min(params.epsilon, 2 ** 56));
  const exponent = binaryExponent(params.epsilon);
  gl.uniform2f(locs.u_epsilonParts, params.epsilon / 2 ** exponent, exponent);
}

export class Divide2DOp {
  static getOutputIsRealOnly(inputA, inputB) {
    return (inputA?.isRealOnly === true && inputB?.isRealOnly === true) ||
      (inputA?.isImagOnly === true && inputB?.isImagOnly === true);
  }

  static getOutputIsImagOnly(inputA, inputB) {
    return (inputA?.isRealOnly === true && inputB?.isImagOnly === true) ||
      (inputA?.isImagOnly === true && inputB?.isRealOnly === true);
  }

  constructor(params = {}) {
    this.params = {
      epsilon: params.epsilon ?? 1e-10,
    };
    validateDivisionEpsilon(this.params.epsilon);
  }

  execute(inputAccA, inputAccB, outputAcc) {
    validateDivisionEpsilon(this.params.epsilon);
    return drawPointwiseBinary2D(inputAccA, inputAccB, outputAcc, FS_DIVIDE_2D, setDivisionUniforms, this.params);
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    if (params.epsilon !== undefined) validateDivisionEpsilon(params.epsilon);
    if (params.epsilon !== undefined) this.params.epsilon = params.epsilon;
  }

  clone() {
    return new Divide2DOp(this.getParams());
  }

  // Division range is unbounded when denominator spans zero.
  // Return null to fall back to scan-based range on full readback.
  static getOutputRange(/* inputRangeA, inputRangeB */) {
    return null;
  }

  static getDomain() {
    return 'gpu';
  }

  static getMetadata() {
    return {
      id: 'divide',
      name: 'Divide',
      symbol: '\\div',
      description: 'Divide two 2D signals element-wise',
      category: 'Arithmetic',
      docPath: '/operationdoc/divide.md',
      mathDefinition: '\\frac{f\\overline{g}}{\\max(|g|^2,\\epsilon)}',
      parameters: [
        {
          name: 'epsilon',
          displayName: 'Epsilon',
          type: 'number',
          default: 1e-10,
          min: Number.MIN_VALUE,
          description: 'Positive floor for squared denominator magnitude |g|²',
        },
      ],
    };
  }
}
