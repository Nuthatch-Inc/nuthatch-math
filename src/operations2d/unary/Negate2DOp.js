/**
 * Negate2DOp - Negate a 2D complex signal
 *
 * GPU-based: -f = (-Re, -Im)
 * Negates both real and imaginary parts.
 */

import { NegateOp } from '../../signals/operations/unary/NegateOp.js';
import { drawUnaryTexture2D } from '../util/drawUnaryTexture2D.js';
import { POINTWISE_REGION_2D } from '../../gpuRuntime/pointwiseRegion2D.js';

export const FS_NEGATE_2D = `#version 300 es
precision highp float;
uniform sampler2D u_source;
${POINTWISE_REGION_2D}
out vec4 outColor;

void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) {
        outColor = vec4(0.0);
        return;
    }

    vec4 src = texelFetch(u_source, data + u_inputOrigin, 0);
    outColor = vec4(-src.r, -src.g, 0.0, 1.0);
}
`;

export class Negate2DOp {
  constructor(params = {}) {
    this.params = {};
  }

  execute(inputAcc, outputAcc) {
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_NEGATE_2D);
  }

  // DANGEROUS ALTERNATIVE CODEPATH: mixed array-domain unary chains keep data
  // in Float64 arrays to avoid GPU transfers between neighboring array operations.
  // Reuse the audited 1D pointwise math, not a separate 2D formula. Remove this
  // adapter if array-domain chain execution is removed; keep GPU/array parity tested.
  executeOpenCV(realIn, imagIn, rows, cols) {
    if (realIn.length !== rows * cols || imagIn.length !== rows * cols) {
      throw new Error('Pointwise 2D channels must match rows × columns.');
    }
    const { real, imag } = new NegateOp().execute({ real: realIn, imag: imagIn });
    return { real, imag };
  }

  getParams() { return {}; }
  setParams() {}

  static getOutputRange(inputRange) {
    if (!inputRange) return null;
    return { minVal: -inputRange.maxVal, maxVal: -inputRange.minVal, isRealOnly: inputRange?.isRealOnly };
  }

  static getOutputIsRealOnly(input) {
    return input?.isRealOnly === true;
  }

  static getOutputIsImagOnly(input) {
    return input?.isImagOnly === true;
  }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'negate',
      name: 'Negate',
      symbol: '-f',
      description: 'Negate signal (flip sign of both real and imaginary parts)',
      category: 'Arithmetic',
      mathDefinition: '-f = -f_{\\text{re}} - \\imagunit \\cdot f_{\\text{im}}',
      parameters: [],
    };
  }
}
