/**
 * Sqrt2DOp - Complex square root of a 2D signal
 *
 * The principal square root has nonnegative real part. On the negative
 * real axis the imaginary part is positive.
 */

import { squareRootDefinition } from '../../signals/operations/commonScalarDefinition.js';
import { PRINCIPAL_SQUARE_ROOT_GLSL } from '../../gpuRuntime/principalSquareRootGLSL.js';
import { SCALED_COMPLEX_GLSL, SMALL_COMPONENT_GLSL } from '../../gpuRuntime/scaledComplexGLSL.js';
import { SquareRootOp } from '../../signals/operations/unary/SquareRootOp.js';
import { drawUnaryTexture2D } from '../util/drawUnaryTexture2D.js';
import { POINTWISE_REGION_2D } from '../../gpuRuntime/pointwiseRegion2D.js';

export const FS_SQRT_2D = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_source;
${POINTWISE_REGION_2D}
out vec4 outColor;
${SCALED_COMPLEX_GLSL}
${SMALL_COMPONENT_GLSL}
${PRINCIPAL_SQUARE_ROOT_GLSL}

void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) {
        outColor = vec4(0.0);
        return;
    }

    vec4 src = texelFetch(u_source, data + u_inputOrigin, 0);
    vec2 root = principalSquareRoot(src.rg);
    outColor = vec4(root, 0.0, 1.0);
}
`;

export class Sqrt2DOp {
  constructor(params = {}) {
    this.params = {};
  }

  execute(inputAcc, outputAcc) {
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_SQRT_2D);
  }

  // DANGEROUS ALTERNATIVE CODEPATH: existing array adapter for OpenCV-domain
  // batching. This is not a separate drag/release definition; match GPU semantics.
  // Remove only when the mixed-domain executor no longer consumes this adapter.
  executeOpenCV(realIn, imagIn, rows, cols) {
    if (realIn.length !== rows * cols || imagIn.length !== rows * cols) {
      throw new Error('Pointwise 2D channels must match rows × columns.');
    }
    const { real, imag } = new SquareRootOp().execute({ real: realIn, imag: imagIn });
    return { real, imag };
  }

  getParams() { return {}; }
  setParams() {}

  static getOutputIsRealOnly(input) {
    return input?.isRealOnly === true && Number.isFinite(input?.minVal) && input.minVal >= 0;
  }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'sqrt',
      name: 'Square Root',
      symbol: '\\sqrt{f}',
      description: 'Complex square root (principal branch)',
      category: 'Transcendental',
      ...squareRootDefinition,
      parameters: [],
    };
  }
}
