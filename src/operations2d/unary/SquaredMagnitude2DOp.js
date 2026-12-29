/**
 * SquaredMagnitude2DOp - Squared magnitude of a 2D complex signal
 *
 * GPU-based: |f|² = Re² + Im²  (real-only output)
 */

import { drawUnaryTexture2D } from '../util/drawUnaryTexture2D.js';
import { POINTWISE_REGION_2D } from '../../gpuRuntime/pointwiseRegion2D.js';
import { COMPLEX_REPRESENTATIONS_GLSL } from '../../gpuRuntime/complexRepresentationsGLSL.js';
import { complexSquaredMagnitude } from '../../signals/complexRepresentations.js';

export const FS_SQUARED_MAGNITUDE_2D = `#version 300 es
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
    float magSq = complexSquaredMagnitude(src.rg);
    outColor = vec4(magSq, 0.0, 0.0, 1.0);
}
`;

export class SquaredMagnitude2DOp {
  constructor(params = {}) {
    this.params = {};
  }

  execute(inputAcc, outputAcc) {
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_SQUARED_MAGNITUDE_2D);
  }

  // DANGEROUS ALTERNATIVE CODEPATH: array-resident OpenCV segments avoid
  // readback/upload for pointwise power. Calls the audited 1D scalar; actual
  // parity: representation-2d-contract-audit.js. Remove with GPU-only segments.
  executeOpenCV(realIn, imagIn, rows, cols) {
    const N = rows * cols;
    const real = new Float64Array(N);
    const imag = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      real[i] = complexSquaredMagnitude(realIn[i], imagIn[i]);
    }
    return { real, imag };
  }

  getParams() { return {}; }
  setParams() {}

  // |f|² = Re² + Im² — always non-negative, upper bound from component range
  static getOutputRange(inputRange) {
    if (!inputRange) return null;
    const M = Math.max(Math.abs(inputRange.minVal), Math.abs(inputRange.maxVal));
    return { minVal: 0, maxVal: 2 * M * M, isRealOnly: true };
  }

  static getOutputIsRealOnly() {
    return true;
  }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'squaredMagnitude',
      name: 'Squared Magnitude',
      symbol: '|f|²',
      description: 'Squared magnitude: Re² + Im² (real-only output)',
      category: 'Complex',
      mathDefinition: '|f|^2 = f_{\\text{re}}^2 + f_{\\text{im}}^2',
      parameters: [],
    };
  }
}
