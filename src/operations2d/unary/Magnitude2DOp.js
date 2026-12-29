import { COMPLEX_REPRESENTATIONS_GLSL } from '../../gpuRuntime/complexRepresentationsGLSL.js';
import { complexMagnitude } from '../../signals/complexRepresentations.js';
/**
 * Magnitude2DOp - Extract magnitude of a 2D complex signal
 *
 * GPU-based magnitude extraction: |f| = sqrt(Re² + Im²)
 * Output is real-only (imaginary part = 0).
 */

import { drawUnaryTexture2D } from '../util/drawUnaryTexture2D.js';
import { POINTWISE_REGION_2D } from '../../gpuRuntime/pointwiseRegion2D.js';

export const FS_MAGNITUDE_2D = `#version 300 es
precision highp float;
uniform sampler2D u_source;
${POINTWISE_REGION_2D}
out vec4 outColor;
${COMPLEX_REPRESENTATIONS_GLSL}

void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) {
        outColor = vec4(0.0);
        return;
    }

    vec4 src = texelFetch(u_source, data + u_inputOrigin, 0);
    float mag = complexMagnitude(src.rg);
    outColor = vec4(mag, 0.0, 0.0, 1.0);
}
`;

export class Magnitude2DOp {
  constructor(params = {}) {
    this.params = {};
  }

  execute(inputAcc, outputAcc) {
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_MAGNITUDE_2D);
  }

  // DANGEROUS ALTERNATIVE CODEPATH: existing array-resident OpenCV segments
  // avoid a GPU roundtrip for this pointwise step. Shared audited 1D scalar;
  // equivalent samples, no neighborhood dependence. GPU/CPU parity is checked
  // by representation-2d-contract-audit.js. Remove when segments stay on GPU.
  executeOpenCV(realIn, imagIn, rows, cols) {
    const N = rows * cols;
    const real = new Float64Array(N);
    const imag = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      real[i] = complexMagnitude(realIn[i], imagIn[i]);
    }
    return { real, imag };
  }

  getParams() { return {}; }
  setParams() {}

  // |f| = √(Re² + Im²) — always non-negative, upper bound from component range
  static getOutputRange(inputRange) {
    if (!inputRange) return null;
    const M = Math.max(Math.abs(inputRange.minVal), Math.abs(inputRange.maxVal));
    return { minVal: 0, maxVal: M * Math.SQRT2, isRealOnly: true };
  }

  static getOutputIsRealOnly() {
    return true;
  }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'magnitude',
      name: 'Magnitude',
      symbol: '|f|',
      description: 'Extract magnitude (absolute value) of complex signal',
      category: 'Complex',
      mathDefinition: '|f| = \\sqrt{f_{\\text{re}}^2 + f_{\\text{im}}^2}',
      complexNote: 'Output is real-only',
      parameters: [],
    };
  }
}
