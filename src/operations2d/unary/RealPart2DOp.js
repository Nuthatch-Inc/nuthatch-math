/**
 * RealPart2DOp - Extract real part of a 2D complex signal
 *
 * GPU-based: Re(f) → output is real-only.
 */

import { RealPartOp } from '../../signals/operations/unary/RealPartOp.js';
import { drawUnaryTexture2D } from '../util/drawUnaryTexture2D.js';
import { POINTWISE_REGION_2D } from '../../gpuRuntime/pointwiseRegion2D.js';

export const FS_REAL_PART_2D = `#version 300 es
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
    outColor = vec4(src.r, 0.0, 0.0, 1.0);
}
`;

export class RealPart2DOp {
  constructor(params = {}) {
    this.params = {};
  }

  execute(inputAcc, outputAcc) {
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_REAL_PART_2D);
  }

  // DANGEROUS ALTERNATIVE CODEPATH: mixed array-domain unary chains keep data
  // in Float64 arrays to avoid GPU transfers between neighboring array operations.
  // Reuse the audited 1D pointwise math, not a separate 2D formula. Remove this
  // adapter if array-domain chain execution is removed; keep GPU/array parity tested.
  executeOpenCV(realIn, imagIn, rows, cols) {
    if (realIn.length !== rows * cols || imagIn.length !== rows * cols) {
      throw new Error('Pointwise 2D channels must match rows × columns.');
    }
    const { real, imag } = new RealPartOp().execute({ real: realIn, imag: imagIn });
    return { real, imag };
  }

  getParams() { return {}; }
  setParams() {}

  static getOutputRange(inputRange, params, input) {
    if (input?.isImagOnly === true) return { minVal: 0, maxVal: 0, isRealOnly: true };
    if (!inputRange) return null;
    return { minVal: inputRange.minVal, maxVal: inputRange.maxVal, isRealOnly: true };
  }

  static getOutputIsRealOnly() {
    return true;
  }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'real',
      name: 'Real Part',
      symbol: '\\text{Re}(f)',
      description: 'Extract real part of complex signal',
      category: 'Complex',
      mathDefinition: '\\text{Re}(f) = f_{\\text{re}}',
      complexNote: 'Output is real-only',
      parameters: [],
    };
  }
}
