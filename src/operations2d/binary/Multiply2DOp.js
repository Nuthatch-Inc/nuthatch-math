/**
 * Multiply2DOp - Multiply two 2D signals on GPU (Hadamard product)
 *
 * Uses complex multiplication: (a + bi)(c + di) = (ac - bd) + (ad + bc)i
 * R channel = real, G channel = imaginary
 *
 * NOTE: Uses VS_QUAD_PASSTHROUGH (no Y-flip) because this is a texture-to-texture
 * operation. Accepted framebuffer orientation is preserved through presentation.
 */

import { BINARY_PRODUCT_GLSL } from '../util/complexArithmeticGLSL.js';
import { drawPointwiseBinary2D } from '../util/textureDraw2D.js';
import { POINTWISE_REGION_2D } from '../../gpuRuntime/pointwiseRegion2D.js';

/**
 * Multiply fragment shader - complex multiplies two textures
 */
export const FS_MULTIPLY_2D = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_texA;     // First operand (R=real, G=imag)
uniform highp sampler2D u_texB;     // Second operand (R=real, G=imag)
${POINTWISE_REGION_2D}
${BINARY_PRODUCT_GLSL}
out vec4 outColor;

// Keep the measured coordinate even when its partner is missing. For
// infinity or NaN, only the sign or zero of the finite gain matters.
float axisProduct(float value, vec2 gain) {
    if ((floatBitsToUint(value) & 0x7fffffffu) >= 0x7f800000u) return value * gain.x;
    vec2 x = binaryParts(value);
    return scaledRatio(vec2(x.x * gain.x, x.y + gain.y), vec2(1.0, 0.0));
}

void main() {
    // Check if outside data bounds
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) {
        outColor = vec4(0.0);
        return;
    }

    vec4 valA = texelFetch(u_texA, data + u_inputOrigin, 0);
    vec4 valB = texelFetch(u_texB, data + u_inputOriginB, 0);
    uvec4 bits = floatBitsToUint(vec4(valA.rg, valB.rg)) & 0x7fffffffu;
    bvec4 finite = lessThan(bits, uvec4(0x7f800000u));
    if (all(finite)) {
        outColor = vec4(finiteProduct(valA.rg, valB.rg, bits, 0.0, vec2(0.0)), 0.0, 1.0);
        return;
    }

    // As in TimesOp, a finite axis multiplier omits zero cross terms
    // when the field contains an unavailable or infinite component.
    bool finiteA = all(finite.xy);
    if (finiteA != all(finite.zw)) {
        vec2 mask = finiteA ? valA.rg : valB.rg;
        vec2 field = finiteA ? valB.rg : valA.rg;
        uvec2 axis = finiteA ? bits.xy : bits.zw;
        if (axis.y == 0u || axis.x == 0u) {
            vec2 gain = binaryParts(axis.y == 0u ? mask.x : mask.y);
            if (axis.y != 0u) field = vec2(-field.y, field.x);
            outColor = vec4(axisProduct(field.x, gain), axisProduct(field.y, gain), 0.0, 1.0);
            return;
        }
    }

    vec2 realPart = valA.r * valB.rg;
    vec2 imagPart = valA.g * vec2(-valB.g, valB.r);
    outColor = vec4(realPart + imagPart, 0.0, 1.0);
}
`;

export class Multiply2DOp {
  static getOutputIsRealOnly(inputA, inputB) {
    return (inputA?.isRealOnly === true && inputB?.isRealOnly === true) ||
      (inputA?.isImagOnly === true && inputB?.isImagOnly === true);
  }

  static getOutputIsImagOnly(inputA, inputB) {
    return (inputA?.isRealOnly === true && inputB?.isImagOnly === true) ||
      (inputA?.isImagOnly === true && inputB?.isRealOnly === true);
  }

  constructor(params = {}) {
    this.params = { ...params };
  }

  execute(inputAccA, inputAccB, outputAcc) {
    return drawPointwiseBinary2D(inputAccA, inputAccB, outputAcc, FS_MULTIPLY_2D);
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    // Multiply has no parameters, but keep interface consistent
  }

  // Interval arithmetic for Hadamard product of two real ranges:
  // [a,b] * [c,d] = [min(ac,ad,bc,bd), max(ac,ad,bc,bd)]
  static getOutputRange(inputRangeA, inputRangeB, params, inputA, inputB) {
    const a = inputRangeA.minVal, b = inputRangeA.maxVal;
    const c = inputRangeB.minVal, d = inputRangeB.maxVal;
    const products = [a * c, a * d, b * c, b * d];
    const min = Math.min(...products), max = Math.max(...products);
    const pureA = inputA?.isRealOnly === true || inputA?.isImagOnly === true;
    const pureB = inputB?.isRealOnly === true || inputB?.isImagOnly === true;
    if (pureA && pureB) {
      return inputA.isImagOnly === true && inputB.isImagOnly === true
        ? { minVal: -max, maxVal: -min }
        : { minVal: min, maxVal: max };
    }
    // Each complex component adds/subtracts two products. Unknown channel
    // metadata cannot justify the narrower real-product interval.
    const bound = 2 * Math.max(Math.abs(min), Math.abs(max));
    return {
      minVal: -bound,
      maxVal: bound,
    };
  }

  static getDomain() {
    return 'gpu';
  }

  static getMetadata() {
    return {
      id: 'multiply',
      name: 'Multiply',
      symbol: '\\times',
      description: 'Multiply two 2D signals element-wise (Hadamard product)',
      category: 'Arithmetic',
      docPath: '/operationdoc/multiply.md',
      mathDefinition: 'f \\times g',
      parameters: [],
    };
  }
}
