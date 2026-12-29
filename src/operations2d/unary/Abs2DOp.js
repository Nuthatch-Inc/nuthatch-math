/**
 * Abs2DOp - Component-wise absolute value of a 2D signal
 *
 * GPU-based: abs(f) = (|Re|, |Im|)
 * Takes absolute value of each component independently.
 * This is NOT magnitude — it preserves the two-component structure.
 */

import { AbsoluteValueOp } from '../../signals/operations/unary/AbsoluteValueOp.js';
import { drawUnaryTexture2D } from '../util/drawUnaryTexture2D.js';
import { POINTWISE_REGION_2D } from '../../gpuRuntime/pointwiseRegion2D.js';

// DANGEROUS ALTERNATIVE CODEPATH: Float32 GPU counterpart of the audited
// Float64 operation used by mixed array chains below. Keep for GPU-resident
// inputs; actual backend parity is checked by sample-reductions-contract-audit.js.
export const FS_ABS_2D = `#version 300 es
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
    outColor = vec4(abs(src.r), abs(src.g), 0.0, 1.0);
}
`;

export class Abs2DOp {
  constructor(params = {}) {
    this.params = {};
  }

  execute(inputAcc, outputAcc) {
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_ABS_2D);
  }

  // DANGEROUS ALTERNATIVE CODEPATH: mixed array-domain chains retain Float64
  // arrays to avoid transfers. Delegate to the audited 1D operation; the GPU
  // kernel is required for GPU-resident inputs. Remove if array chaining ends.
  executeOpenCV(realIn, imagIn, rows, cols) {
    if (realIn.length !== rows * cols || imagIn.length !== rows * cols) {
      throw new Error('Pointwise 2D channels must match rows × columns.');
    }
    const { real, imag } = new AbsoluteValueOp(this.params).execute({ real: realIn, imag: imagIn });
    return { real, imag };
  }

  getParams() { return {}; }
  setParams() {}

  static getOutputRange(inputRange) {
    if (!inputRange) return null;
    return {
      minVal: 0,
      maxVal: Math.max(Math.abs(inputRange.minVal), Math.abs(inputRange.maxVal)),
      isRealOnly: inputRange?.isRealOnly,
    };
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
      id: 'abs',
      name: 'Absolute Value',
      symbol: '\\text{abs}(f)',
      description: 'Component-wise absolute value (|Re|, |Im|)',
      category: 'Arithmetic',
      mathDefinition: '\\text{abs}(f) = (|f_{\\text{re}}|, |f_{\\text{im}}|)',
      complexNote: 'Applied independently to each component. Use Magnitude for |f| = √(Re²+Im²).',
      parameters: [],
    };
  }
}
