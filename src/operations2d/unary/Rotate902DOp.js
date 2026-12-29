/**
 * Rotate902DOp - Rotate 2D signal by 90° increments
 *
 * GPU-based coordinate remapping.
 * Direction: clockwise (CW) or counter-clockwise (CCW).
 * Rectangular outputs swap width and height.
 */

import { drawUnaryTexture2D, setPermutationRegions2D } from '../util/drawUnaryTexture2D.js';

export const FS_ROTATE90_2D = `#version 300 es
precision highp float;
uniform sampler2D u_source;
uniform ivec2 u_inputSize;
uniform ivec2 u_inputOrigin;
uniform ivec2 u_outputOrigin;
uniform int u_direction;
out vec4 outColor;
void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_inputSize.yx))) {
        outColor = vec4(0.0);
        return;
    }
    ivec2 source = u_direction == 0 ? ivec2(u_inputSize.x - 1 - data.y, data.x) : ivec2(data.y, u_inputSize.y - 1 - data.x);
    vec4 value = texelFetch(u_source, source + u_inputOrigin, 0);
    outColor = vec4(value.rg, 0.0, 1.0);
}
`;

function validateDirection(direction) {
  if (direction !== 'cw' && direction !== 'ccw') throw new RangeError('Rotation direction must be cw or ccw.');
  return direction;
}

function rotationDefinition(params = {}) {
  if (params.direction === 'ccw') {
    return '\\text{rot}_{90}^{\\text{CCW}}(f)(x,y) = f(y, N_y - 1 - x)';
  }
  return '\\text{rot}_{90}^{\\text{CW}}(f)(x,y) = f(N_x - 1 - y, x)';
}

function setRotationUniforms(gl, program, input, output, params) {
  setPermutationRegions2D(gl, program, input, output);
  gl.uniform1i(program.locs.u_direction, params.direction === 'ccw' ? 1 : 0);
}

export class Rotate902DOp {
  constructor(params = {}) {
    this.params = {
      direction: validateDirection(params.direction === undefined ? 'cw' : params.direction),
    };
  }

  execute(inputAcc, outputAcc) {
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_ROTATE90_2D, setRotationUniforms, this.params);
  }

  getParams() { return { ...this.params }; }

  setParams(params) {
    if (params.direction !== undefined) this.params.direction = validateDirection(params.direction);
  }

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
      id: 'rotate90',
      name: 'Rotate 90°',
      symbol: '\\text{rot}_{90}(f)',
      description: 'Rotate signal by 90° (clockwise or counter-clockwise)',
      category: 'Spatial',
      mathDefinition: rotationDefinition(),
      getMathDefinition: rotationDefinition,
      parameters: [
        {
          name: 'direction',
          displayName: 'Direction',
          type: 'select',
          options: [
            { value: 'cw', label: 'Clockwise' },
            { value: 'ccw', label: 'Counter-clockwise' },
          ],
          default: 'cw',
          description: 'Rotation direction',
        },
      ],
    };
  }
}
