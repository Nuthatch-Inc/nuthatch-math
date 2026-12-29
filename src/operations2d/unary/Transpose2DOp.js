/**
 * Transpose2DOp - Transpose a 2D signal (swap rows and columns)
 *
 * GPU-based: f^T(x,y) = f(y,x)
 * Rectangular outputs swap width and height.
 */

import { drawUnaryTexture2D, setPermutationRegions2D } from '../util/drawUnaryTexture2D.js';

export const FS_TRANSPOSE_2D = `#version 300 es
precision highp float;
uniform sampler2D u_source;
uniform ivec2 u_inputSize;
uniform ivec2 u_inputOrigin;
uniform ivec2 u_outputOrigin;

out vec4 outColor;
void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_inputSize.yx))) {
        outColor = vec4(0.0);
        return;
    }
    ivec2 source = data.yx;
    vec4 value = texelFetch(u_source, source + u_inputOrigin, 0);
    outColor = vec4(value.rg, 0.0, 1.0);
}
`;

export class Transpose2DOp {
  constructor(params = {}) {
    this.params = {};
  }

  execute(inputAcc, outputAcc) {
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_TRANSPOSE_2D, setPermutationRegions2D);
  }

  getParams() { return {}; }
  setParams() {}

  // Pixel rearrangement only — values unchanged
  static getOutputRange(inputRange, _params, input) {
    if (!inputRange) return inputRange;
    return { ...inputRange, isRealOnly: input?.isRealOnly === true };
  }

  static getOutputIsRealOnly(input) {
    return input?.isRealOnly === true;
  }

  static getOutputDimensions(_params, dimX, dimY) {
    return { dimX: dimY, dimY: dimX };
  }

  static getOutputIsImagOnly(input) {
    return input?.isImagOnly === true;
  }

  static getDomain() { return 'gpu'; }

  static getMetadata() {
    return {
      id: 'transpose',
      name: 'Transpose',
      symbol: 'f^T',
      description: 'Swap the spatial axes from the bottom left. To exchange displayed rows and columns, choose Matrix Transpose.',
      category: 'Spatial',
      mathDefinition: 'f^T(x,y) = f(y,x)',
      parameters: [],
    };
  }
}
