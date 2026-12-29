import { LOG_COMPLEX_MAGNITUDE_GLSL } from '../../gpuRuntime/logComplexMagnitudeGLSL.js';
import { DecibelsOp } from '../../signals/operations/unary/DecibelsOp.js';
import { displayFloorError, validateDisplayFloor } from '../../signals/optics2d/logDisplayParameters.js';
import { ContextResourceCache } from '../../gpuRuntime/ContextResourceCache.js';
const programs = new ContextResourceCache();
/**
 * Decibel2DOp - Convert 2D signal to decibel scale
 *
 * GPU-based: dB(f) = 20 · log10(|f|)
 * Computes magnitude first, then converts to dB.
 * Output is real-only.
 *
 * Floor parameter prevents -Infinity for zero values.
 */

import { logComplexMagnitude } from '../../signals/logComplexMagnitude.js';
import { VS_QUAD_PASSTHROUGH } from '../../shaders/common.js';
import { POINTWISE_REGION_2D, setPointwiseRegions2D } from '../../gpuRuntime/pointwiseRegion2D.js';

export const FS_DECIBEL_2D = `#version 300 es
precision highp float;
uniform sampler2D u_source;
uniform float u_floor;        // Floor in dB (e.g., -120)
${POINTWISE_REGION_2D}
out vec4 outColor;
${LOG_COMPLEX_MAGNITUDE_GLSL}

void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) {
        outColor = vec4(0.0);
        return;
    }

    vec4 src = texelFetch(u_source, data + u_inputOrigin, 0);
    highp uint special = nonfiniteMagnitudeBits(src.rg);
    if (special != 0u) {
        outColor = vec4(uintBitsToFloat(special), 0.0, 0.0, 1.0);
        return;
    }
    float scale = max(abs(src.r), abs(src.g));

    // 20 * log10(mag) = 20 * log(mag) / log(10)
    // log10(x) = log(x) / log(10) ≈ log(x) * 0.4342944819
    float dB;
    if (scale == 0.0) {
        dB = u_floor;
    } else {
        // Normalize before squaring; compute log magnitude without overflow.
        dB = 20.0 * logNonzeroComplexMagnitude(src.rg) * 0.4342944819;
        dB = max(dB, u_floor);
    }

    outColor = vec4(dB, 0.0, 0.0, 1.0);
}
`;

export class Decibel2DOp {
  constructor(params = {}) {
    this.params = {
      floor: validateDisplayFloor(params.floor ?? -120),
    };
  }

  _getShaderProgram(acc) {
    let program = programs.get(acc.gl);
    if (!program) {
      program = acc.createProgram(VS_QUAD_PASSTHROUGH, FS_DECIBEL_2D);
      if (program) programs.set(acc.gl, program);
    }
    return program;
  }

  execute(inputAcc, outputAcc) {
    if (!inputAcc?.gl || !outputAcc?.gl || inputAcc.gl !== outputAcc.gl || inputAcc.contextLost || outputAcc.contextLost || inputAcc.accumTexture === outputAcc.accumTexture) {
      return false;
    }

    const gl = outputAcc.gl;
    const prog = this._getShaderProgram(outputAcc);
    if (!prog) return false;

    const inputTex = inputAcc.accumTexture;
    if (!inputTex) return false;

    gl.bindFramebuffer(gl.FRAMEBUFFER, outputAcc.fbo);
    gl.viewport(0, 0, outputAcc.width, outputAcc.height);
    gl.disable(gl.BLEND);
    gl.colorMask(true, true, true, true);

    gl.useProgram(prog.handle);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, inputTex);
    gl.uniform1i(prog.locs.u_source, 0);

    gl.uniform1f(prog.locs.u_floor, this.params.floor);
    setPointwiseRegions2D(gl, prog, inputAcc, outputAcc);

    outputAcc.drawQuad(prog);
    outputAcc.dataVersion++;

    return true;
  }

  // DANGEROUS ALTERNATIVE CODEPATH: existing mixed array-chain adapter.
  // Calls the audited 1D operation with reference 1; no duplicate JS formula.
  // Remove when array-domain batching no longer consumes this adapter.
  executeOpenCV(realIn, imagIn, rows, cols) {
    if (realIn.length !== rows * cols || imagIn.length !== rows * cols) {
      throw new Error('Pointwise 2D channels must match rows × columns.');
    }
    const { real, imag } = new DecibelsOp(this.params).execute({real:realIn, imag:imagIn});
    return { real, imag };
  }

  getParams() { return { ...this.params }; }

  setParams(params) {
    if (params.floor !== undefined) this.params.floor = validateDisplayFloor(params.floor);
  }

  static getParameterError(params = {}) { return displayFloorError(params.floor ?? -120); }

  static getOutputRange(inputRange, params = {}) {
    const floor = validateDisplayFloor(params.floor ?? -120);
    if (!inputRange) return null;
    const M = Math.max(Math.abs(inputRange.minVal), Math.abs(inputRange.maxVal));
    const maxVal = M > 0 ? Math.max((20 / Math.LN10) * logComplexMagnitude(M, M), floor) : floor;
    return { minVal: floor, maxVal, isRealOnly: true };
  }

  static getOutputIsRealOnly() {
    return true;
  }

  static getOutputIsImagOnly() { return false; }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'decibels',
      name: 'Decibel',
      symbol: '\\text{dB}(f)',
      description: 'Convert to decibel scale: 20·log₁₀(|f|)',
      category: 'Complex',
      mathDefinition: '\\mathrm{dB}(f)=\\max(d_{\\min},20\\log_{10}|f|)',
      complexNote: 'Output is real-only',
      parameters: [
        {
          name: 'floor',
          displayName: 'Floor (dB)',
          type: 'number',
          default: -120,
          step: 10,
          description: 'Minimum dB value (prevents -∞ for zero inputs)',
        },
      ],
    };
  }
}
