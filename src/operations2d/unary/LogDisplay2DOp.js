/** Canonical GPU magnitude-compression operation. */
import { VS_QUAD_PASSTHROUGH } from '../../shaders/common.js';
import { POINTWISE_REGION_2D, setPointwiseRegions2D } from '../../gpuRuntime/pointwiseRegion2D.js';
import { LOG_COMPLEX_MAGNITUDE_GLSL } from '../../gpuRuntime/logComplexMagnitudeGLSL.js';
import { ContextResourceCache } from '../../gpuRuntime/ContextResourceCache.js';
import { logDisplayEquation, logDisplayParameterError, logDisplayParameters, LOG_DISPLAY_MODES, MAX_GPU_FLOAT } from '../../signals/optics2d/logDisplayParameters.js';
import { logMagnitudePeak2D } from '../util/logMagnitudePeak2D.js';

// The kernel validates all saved settings, including inactive modes.
// Keep any invalid value reachable so the calculation can be repaired.
const forMode = mode => (params = {}) =>
  (params.mode ?? 'db') === mode || Boolean(logDisplayParameterError(params));

const programs = new ContextResourceCache();
export const FS_LOG_DISPLAY_2D = `#version 300 es
precision highp float;
uniform sampler2D u_source;
uniform int u_mode;
uniform float u_floor, u_factor, u_gamma, u_logThreshold, u_logEps, u_logPeak;
${POINTWISE_REGION_2D}
${LOG_COMPLEX_MAGNITUDE_GLSL}
out vec4 outColor;

// Gamma and the linear part of SymLog can have subnormal output even
// when the peak or the threshold is ordinary.
float displayExp(float x) {
  return x < -80.0 ? scaleDown32(exp(x + log(two32))) : exp(x);
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy) - u_outputOrigin;
  if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, u_logicalSize))) {
    outColor = vec4(0.0); return;
  }
  vec2 value = texelFetch(u_source, p + u_inputOrigin, 0).rg;
  highp uint special = nonfiniteMagnitudeBits(value);
  if (special != 0u) {
    outColor = vec4(uintBitsToFloat(special), 0.0, 0.0, 1.0);
    return;
  }
  bool zero = all(equal(floatBitsToUint(value) & 0x7fffffffu, uvec2(0u)));
  float result;
  if (zero) {
    result = u_mode == 0 ? u_logEps / log(10.0) : u_mode == 1 ? u_floor : 0.0;
  } else {
    float logM = logComplexMagnitude(value, u_mode == 0 ? 1.0 / log(10.0) : 1.0);
    if (u_mode == 0) result = max(logM, u_logEps / log(10.0));
    else if (u_mode == 1) result = max(u_floor, u_factor * min(logM-u_logPeak, 0.0) / log(10.0));
    else if (u_mode == 2) {
      float relative = logM-u_logThreshold;
      result = relative <= 0.0 ? displayExp(relative) : 1.0+relative/log(10.0);
    } else result = displayExp(u_gamma * min(logM-u_logPeak, 0.0));
  }
  outColor = vec4(result, 0.0, 0.0, 1.0);
}
`;

export class LogDisplay2DOp {
  constructor(params = {}) { this.params = logDisplayParameters(params); }

  execute(input, output) {
    if (!input?.gl || !output?.gl || input.gl !== output.gl || input.contextLost || output.contextLost ||
        !input.accumTexture || input.accumTexture === output.accumTexture) return false;
    const gl = output.gl;
    let program = programs.get(gl);
    if (!program) {
      program = output.createProgram(VS_QUAD_PASSTHROUGH, FS_LOG_DISPLAY_2D);
      if (!program) return false;
      programs.set(gl, program);
    }
    const p = this.params;
    const logPeak = p.mode === 'db' || p.mode === 'gamma' ? logMagnitudePeak2D(input) : 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, output.fbo);
    gl.viewport(0, 0, output.width, output.height);
    gl.disable(gl.BLEND);
    gl.colorMask(true, true, true, true);
    gl.useProgram(program.handle);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, input.accumTexture);
    gl.uniform1i(program.locs.u_source, 0);
    gl.uniform1i(program.locs.u_mode, LOG_DISPLAY_MODES.indexOf(p.mode));
    gl.uniform1f(program.locs.u_floor, p.floor);
    gl.uniform1f(program.locs.u_factor, p.amplitude ? 20 : 10);
    gl.uniform1f(program.locs.u_gamma, p.gamma);
    gl.uniform1f(program.locs.u_logThreshold, Math.log(p.linthresh));
    gl.uniform1f(program.locs.u_logEps, Math.log(p.eps));
    gl.uniform1f(program.locs.u_logPeak, logPeak);
    setPointwiseRegions2D(gl, program, input, output);
    output.drawQuad(program);
    output.dataVersion++;
    return true;
  }

  getParams() { return { ...this.params }; }
  setParams(params) { this.params = logDisplayParameters({ ...this.params, ...params }); }
  static getParameterError(params) { return logDisplayParameterError(params); }
  static validateExecutionDimensions(params) { logDisplayParameters(params); }
  static getOutputIsRealOnly() { return true; }
  static getOutputIsImagOnly() { return false; }
  static getDomain() { return 'gpu'; }

  static getMetadata() {
    return {
      id: 'log-display',
      name: 'Log / dB Display',
      symbol: '\\mathcal{D}',
      description: 'Dynamic-range display transform: log, dB, symlog, or gamma of the magnitude',
      category: 'Optics',
      docKey: 'log-display',
      mathDefinition: logDisplayEquation('f'),
      getMathDefinition: (params, formatNumber) => logDisplayEquation('f', params, true, formatNumber),
      getComplexNote: ({ mode = 'db' } = {}) => mode === 'db' || mode === 'gamma'
        ? 'PeakRef is the largest input magnitude, or 1 for an all-zero input. The output is real.'
        : 'The output is real.',
      parameters: [
        {
          name: 'mode',
          displayName: 'Mode',
          type: 'select',
          default: 'db',
          options: ['log', 'db', 'symlog', 'gamma'],
          description: 'Display mapping applied to the magnitude',
        },
        {
          name: 'amplitude',
          visibleWhen: forMode('db'),
          displayName: 'Amplitude dB (20 log10)',
          type: 'boolean',
          default: false,
          description: 'Use 20 log10 for field amplitudes. Leave off for power or intensity (10 log10).',
        },
        {
          name: 'floor',
          visibleWhen: forMode('db'),
          displayName: 'Floor (dB)',
          type: 'number',
          default: -120,
          step: 10,
          description: 'Minimum output level',
        },
        {
          name: 'gamma',
          visibleWhen: forMode('gamma'),
          displayName: 'Gamma',
          type: 'number',
          default: 0.5,
          min: Number.MIN_VALUE,
          max: MAX_GPU_FLOAT,
          step: 0.05,
          description: 'Positive power-law exponent',
        },
        {
          name: 'linthresh',
          visibleWhen: forMode('symlog'),
          displayName: 'Linear Threshold',
          type: 'number',
          default: 1,
          min: Number.MIN_VALUE,
          step: 0.1,
          description: 'Magnitude where the linear scale changes to logarithmic',
        },
      ],
    };
  }
}
