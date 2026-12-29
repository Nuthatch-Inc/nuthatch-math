/**
 * FFTShift2DOp - Swap quadrants of a 2D signal (center DC component)
 *
 * GPU-based: Swaps diagonally opposite quadrants.
 * Q0↔Q3 and Q1↔Q2 where quadrants are:
 *   Q0(TL) | Q1(TR)
 *   -------+-------
 *   Q2(BL) | Q3(BR)
 *
 * This is self-inverse when both axis lengths are even (or one).
 */

import { drawUnaryTexture2D, setPermutationRegions2D } from '../util/drawUnaryTexture2D.js';

export const FS_FFTSHIFT_2D = `#version 300 es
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
    ivec2 source = (data + (u_inputSize + ivec2(1)) / 2) % u_inputSize;
    vec4 value = texelFetch(u_source, source + u_inputOrigin, 0);
    outColor = vec4(value.rg, 0.0, 1.0);
}
`;

export class FFTShift2DOp {
  constructor(params = {}) {
    this.params = {};
  }

  execute(inputAcc, outputAcc) {
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_FFTSHIFT_2D, setPermutationRegions2D);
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

  static getMetadata() {
    return {
      id: 'fftshift',
      name: 'FFT Shift',
      symbol: '\\text{fftshift}(f)',
      description: 'Shift index zero to the center (self-inverse for even axis lengths)',
      category: 'Spatial',
      mathDefinition: '\\operatorname{fftshift}(f)[x,y]=f[(x+\\lceil N_x/2\\rceil)\\bmod N_x,(y+\\lceil N_y/2\\rceil)\\bmod N_y]',
      parameters: [],
    };
  }
}
