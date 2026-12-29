/**
 * Subtract2DOp - Subtract two 2D signals on GPU
 *
 * Uses complex subtraction: (a + bi) - (c + di) = (a-c) + (b-d)i
 * R channel = real, G channel = imaginary
 *
 * NOTE: Uses VS_QUAD_PASSTHROUGH (no Y-flip) because this is a texture-to-texture
 * operation. Accepted framebuffer orientation is preserved through presentation.
 */

import { BINARY_ADD_GLSL } from '../util/complexArithmeticGLSL.js';
import { drawPointwiseBinary2D } from '../util/textureDraw2D.js';
import { additiveOperationRange } from '../../operationResultRange.js';
import { POINTWISE_REGION_2D } from '../../gpuRuntime/pointwiseRegion2D.js';

/**
 * Subtract fragment shader - subtracts two textures channel-wise
 */
export const FS_SUBTRACT_2D = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_texA;     // First operand (R=real, G=imag)
uniform highp sampler2D u_texB;     // Second operand (R=real, G=imag)
${POINTWISE_REGION_2D}
${BINARY_ADD_GLSL}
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

    // Complex subtraction: (a + bi) - (c + di) = (a-c) + (b-d)i
    float realResult = addComponent(valA.r, -valB.r);
    float imagResult = addComponent(valA.g, -valB.g);

    outColor = vec4(realResult, imagResult, 0.0, 1.0);
}
`;

export class Subtract2DOp {
  static getOutputIsRealOnly(inputA, inputB) {
    return inputA?.isRealOnly === true && inputB?.isRealOnly === true;
  }

  static getOutputIsImagOnly(inputA, inputB) {
    return inputA?.isImagOnly === true && inputB?.isImagOnly === true;
  }

  constructor(params = {}) {
    this.params = { ...params };
  }

  execute(inputAccA, inputAccB, outputAcc) {
    return drawPointwiseBinary2D(inputAccA, inputAccB, outputAcc, FS_SUBTRACT_2D);
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    // Subtract has no parameters, but keep interface consistent
  }

  static getOutputRange(inputRangeA, inputRangeB, params, inputA, inputB) {
    return additiveOperationRange(inputRangeA, inputRangeB, inputA, inputB, true);
  }

  static getDomain() {
    return 'gpu';
  }

  static getMetadata() {
    return {
      id: 'subtract',
      name: 'Subtract',
      symbol: '-',
      description: 'Subtract two 2D signals',
      category: 'Arithmetic',
      docPath: '/operationdoc/subtract.md',
      mathDefinition: 'f - g',
      parameters: [],
    };
  }
}
