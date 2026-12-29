import { EXPONENTIAL_COMPONENT_GLSL } from '../../gpuRuntime/exponentialComponentGLSL.js';
import { BOUNDED_RADIAN_PHASOR_GLSL } from '../../shaders/trigonometry.js';
import { complexExponentialInto } from '../../signals/complexExponential.js';
import { exponentialDefinition } from '../../signals/operations/commonScalarDefinition.js';
/**
 * Exp2DOp - Complex exponential of a 2D signal
 *
 * GPU-based: exp(z) = e^Re · (cos(Im) + i·sin(Im))
 */

import { drawUnaryTexture2D } from '../util/drawUnaryTexture2D.js';
import { POINTWISE_REGION_2D } from '../../gpuRuntime/pointwiseRegion2D.js';

// DANGEROUS ALTERNATIVE CODEPATH: GPU-resident Float32 implementation of the
// shared Float64 kernel used by 1D and mixed-domain arrays. Both paths are
// parity-audited; remove only if those backends share one compiled kernel.
export const FS_EXP_2D = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_source;
${POINTWISE_REGION_2D}
out vec4 outColor;
${EXPONENTIAL_COMPONENT_GLSL}
${BOUNDED_RADIAN_PHASOR_GLSL}

void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) {
        outColor = vec4(0.0);
        return;
    }

    vec4 src = texelFetch(u_source, data + u_inputOrigin, 0);
    float eMag = exp(src.r);
    // For tiny angles the correctly rounded pair is (1,y), including signed zero.
    vec2 phasor = abs(src.g) <= 0.000244140625 ? vec2(1.0, src.g)
        : abs(src.g) <= 4096.0 ? boundedRadianPhasor(src.g) : vec2(cos(src.g), sin(src.g));
    float resultReal = exponentialComponent(src.r, phasor.x, eMag);
    float resultImag = exponentialComponent(src.r, phasor.y, eMag);

    outColor = vec4(resultReal, resultImag, 0.0, 1.0);
}
`;

export class Exp2DOp {
  constructor(params = {}) {
    this.params = {};
  }

  execute(inputAcc, outputAcc) {
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_EXP_2D);
  }

  // DANGEROUS ALTERNATIVE CODEPATH: mixed-domain batching requires an array
  // adapter. Delegate to the audited 1D kernel; remove with that executor path.
  executeOpenCV(realIn, imagIn, rows, cols) {
    const N = rows * cols;
    const real = new Float64Array(N);
    const imag = new Float64Array(N);
    complexExponentialInto(realIn, imagIn, real, imag);
    return { real, imag };
  }

  getParams() { return {}; }
  setParams() {}

  static getOutputIsRealOnly(input) {
    return input?.isRealOnly === true;
  }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'exp',
      name: 'Exp',
      symbol: '\\exp(f)',
      description: 'Compute the complex exponential from the real and imaginary components.',
      category: 'Transcendental',
      ...exponentialDefinition,
      parameters: [],
    };
  }
}
