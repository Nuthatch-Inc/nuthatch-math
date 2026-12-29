import { COMPLEX_REPRESENTATIONS_GLSL } from '../../gpuRuntime/complexRepresentationsGLSL.js';
import { LOG_SCALED_COMPLEX_MAGNITUDE_GLSL } from '../../gpuRuntime/logComplexMagnitudeGLSL.js';
/**
 * Log2DOp - Complex logarithm of a 2D signal
 *
 * GPU-based: log(z) = ln|z| + i·arg(z)
 * Uses the principal branch of the complex logarithm.
 * For zero inputs, returns floor value.
 */

import { logComplexMagnitude } from '../../signals/logComplexMagnitude.js';
import { displayFloorError, validateDisplayFloor } from '../../signals/optics2d/logDisplayParameters.js';
import { drawUnaryTexture2D } from '../util/drawUnaryTexture2D.js';
import { POINTWISE_REGION_2D, setPointwiseRegions2D } from '../../gpuRuntime/pointwiseRegion2D.js';

export const FS_LOG_2D = `#version 300 es
precision highp float;
uniform sampler2D u_source;
uniform float u_floor;
${POINTWISE_REGION_2D}
out vec4 outColor;
${COMPLEX_REPRESENTATIONS_GLSL}
${LOG_SCALED_COMPLEX_MAGNITUDE_GLSL}

void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) {
        outColor = vec4(0.0);
        return;
    }

    vec4 src = texelFetch(u_source, data + u_inputOrigin, 0);
    highp uint special = nonfiniteMagnitudeBits(src.rg);
    if (special != 0u) {
        // The phase still distinguishes the axes and quadrants at infinity.
        outColor = vec4(uintBitsToFloat(special), complexPhaseFromDirection(src.rg, vec2(0.0)), 0.0, 1.0);
        return;
    }
    float scale = max(abs(src.r), abs(src.g));

    vec2 normalized = scale == 0.0 ? vec2(0.0) : scaleComplex(src.rg, scale);
    float logMag;
    if (scale == 0.0) {
        logMag = u_floor;
    } else {
        logMag = max(logScaledComplexMagnitude(src.rg, scale, normalized), u_floor);
    }

    float phase = complexPhaseFromDirection(src.rg, normalized);

    outColor = vec4(logMag, phase, 0.0, 1.0);
}
`;

function setLogUniforms(gl, prog, input, output, params) {
  setPointwiseRegions2D(gl, prog, input, output);
  gl.uniform1f(prog.locs.u_floor, params.floor);
}

export class Log2DOp {
  constructor(params = {}) {
    this.params = {
      floor: validateDisplayFloor(params.floor ?? -30),
    };
  }

  execute(inputAcc, outputAcc) {
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_LOG_2D, setLogUniforms, this.params);
  }

  // DANGEROUS ALTERNATIVE CODEPATH: existing array adapter for OpenCV-domain
  // batching. This is not a separate drag/release definition; match GPU semantics.
  // Remove only when the mixed-domain executor no longer consumes this adapter.
  executeOpenCV(realIn, imagIn, rows, cols) {
    const N = rows * cols;
    const real = new Float64Array(N);
    const imag = new Float64Array(N);
    const floor = this.params.floor;
    for (let i = 0; i < N; i++) {
      const re = realIn[i], im = imagIn[i];
      real[i] = Math.max(logComplexMagnitude(re, im), floor);
      imag[i] = re === 0 && im === 0 ? 0 : Math.atan2(im, re);
    }
    return { real, imag };
  }

  getParams() { return { ...this.params }; }

  setParams(params) {
    if (params.floor !== undefined) this.params.floor = validateDisplayFloor(params.floor);
  }

  static getParameterError(params = {}) { return displayFloorError(params.floor ?? -30); }

  static getOutputIsRealOnly() {
    return false;
  }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'log',
      name: 'Log',
      symbol: '\\log(f)',
      description: 'Compute the complex natural logarithm from magnitude and phase.',
      category: 'Transcendental',
      mathDefinition: 'L(f) = \\max(\\ln|f|, c) + \\imagunit \\arg(f)',
      complexNote: 'The floor c limits the real part. A zero input gives c with imaginary part zero.',
      parameters: [
        {
          name: 'floor',
          displayName: 'Floor',
          type: 'number',
          default: -30,
          step: 5,
          description: 'The smallest value allowed for the logarithm of the magnitude.',
        },
      ],
    };
  }
}
