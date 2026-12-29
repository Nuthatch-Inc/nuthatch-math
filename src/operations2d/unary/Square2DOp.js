/**
 * Square2DOp - Complex square of a 2D signal
 *
 * GPU-based: z² = (Re² - Im²) + i·(2·Re·Im)
 */

import { squareDefinition } from '../../signals/operations/commonScalarDefinition.js';
import { SquareOp } from '../../signals/operations/unary/SquareOp.js';
import { COMPLEX_SQUARE_GLSL } from '../../gpuRuntime/complexSquareGLSL.js';
import { SMALL_COMPONENT_GLSL } from '../../gpuRuntime/scaledComplexGLSL.js';
import { drawUnaryTexture2D } from '../util/drawUnaryTexture2D.js';
import { POINTWISE_REGION_2D } from '../../gpuRuntime/pointwiseRegion2D.js';

export const FS_SQUARE_2D = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_source;
${POINTWISE_REGION_2D}
out vec4 outColor;
${SMALL_COMPONENT_GLSL}
${COMPLEX_SQUARE_GLSL}

void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) {
        outColor = vec4(0.0);
        return;
    }

    vec4 src = texelFetch(u_source, data + u_inputOrigin, 0);
    outColor = vec4(complexSquare(src.rg), 0.0, 1.0);
}
`;

export class Square2DOp {
  constructor(params = {}) {
    this.params = {};
  }

  execute(inputAcc, outputAcc) {
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_SQUARE_2D);
  }

  // DANGEROUS ALTERNATIVE CODEPATH: array-resident mixed-domain chains avoid
  // GPU transfers. Reuse audited 1D math; remove if array batching is removed.
  executeOpenCV(realIn, imagIn, rows, cols) {
    if (realIn.length !== rows * cols || imagIn.length !== rows * cols) {
      throw new Error('Pointwise 2D channels must match rows × columns.');
    }
    const { real, imag } = new SquareOp().execute({ real: realIn, imag: imagIn });
    return { real, imag };
  }

  getParams() { return {}; }
  setParams() {}

  static getOutputIsRealOnly(input) {
    return input?.isRealOnly === true || input?.isImagOnly === true;
  }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'square',
      name: 'Square',
      symbol: 'f^2',
      description: 'Square a complex signal using its real and imaginary components.',
      category: 'Math',
      ...squareDefinition,
      parameters: [],
    };
  }
}
