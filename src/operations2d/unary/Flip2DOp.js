/**
 * FlipH2DOp - Flip 2D signal horizontally
 * FlipV2DOp - Flip 2D signal vertically
 *
 * GPU-based coordinate remapping.
 */

import { drawUnaryTexture2D, setPermutationRegions2D } from '../util/drawUnaryTexture2D.js';

export const FS_FLIPH_2D = `#version 300 es
precision highp float;
uniform sampler2D u_source;
uniform ivec2 u_inputSize;
uniform ivec2 u_inputOrigin;
uniform ivec2 u_outputOrigin;
out vec4 outColor;
void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_inputSize))) {
        outColor = vec4(0.0);
        return;
    }
    ivec2 source = ivec2(u_inputSize.x - 1 - data.x, data.y);
    vec4 value = texelFetch(u_source, source + u_inputOrigin, 0);
    outColor = vec4(value.rg, 0.0, 1.0);
}
`;

export const FS_FLIPV_2D = `#version 300 es
precision highp float;
uniform sampler2D u_source;
uniform ivec2 u_inputSize;
uniform ivec2 u_inputOrigin;
uniform ivec2 u_outputOrigin;
out vec4 outColor;
void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_inputSize))) {
        outColor = vec4(0.0);
        return;
    }
    ivec2 source = ivec2(data.x, u_inputSize.y - 1 - data.y);
    vec4 value = texelFetch(u_source, source + u_inputOrigin, 0);
    outColor = vec4(value.rg, 0.0, 1.0);
}
`;

function createFlipOp(axis) {
  const isHorizontal = axis === 'h';
  const shader = isHorizontal ? FS_FLIPH_2D : FS_FLIPV_2D;

  return class {
    constructor(params = {}) {
      this.params = {};
    }

    execute(inputAcc, outputAcc) {
      return drawUnaryTexture2D(inputAcc, outputAcc, shader, setPermutationRegions2D);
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

    static getOutputIsImagOnly(input) {
      return input?.isImagOnly === true;
    }

    static getDomain() { return 'gpu'; }
  };
}

export const FlipH2DOp = createFlipOp('h');
FlipH2DOp.getMetadata = () => ({
  id: 'fliph',
  name: 'Flip Horizontal',
  symbol: '\\text{flipH}(f)',
  description: 'Mirror signal left-to-right',
  category: 'Spatial',
  mathDefinition: '\\text{flipH}(f)(x,y) = f(N_x - 1 - x, y)',
  parameters: [],
});

export const FlipV2DOp = createFlipOp('v');
FlipV2DOp.getMetadata = () => ({
  id: 'flipv',
  name: 'Flip Vertical',
  symbol: '\\text{flipV}(f)',
  description: 'Mirror signal top-to-bottom',
  category: 'Spatial',
  mathDefinition: '\\text{flipV}(f)(x,y) = f(x, N_y - 1 - y)',
  parameters: [],
});
