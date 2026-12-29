import { thresholdLessonDefinition } from '../../signals/operations/thresholdEquation.js';
import { validateThresholdParameters, updateThresholdParameters, thresholdsComponents } from '../../signals/operations/thresholdParameters.js';
import { thresholdSamplesInto } from '../../signals/operations/thresholdSamples.js';
import { MAGNITUDE_CUTOFF_GLSL, setThresholdCutoff } from '../util/thresholdCutoff.js';
/**
 * Threshold2DOp - Threshold of a 2D signal (binary or to-zero)
 *
 * GPU-based: Applies threshold to signal.
 *
 * Options:
 * - mode: 'binary' (0 or 1) or 'tozero' (pass through or zero)
 * - absolute: If true (default), compare |value| to threshold (independent mode)
 * - invert: If true, flip which side passes
 * - complexMode: 'independent' (threshold real and imag parts separately, default),
 *               'magnitude' (threshold based on |z|)
 */

import { drawUnaryTexture2D } from '../util/drawUnaryTexture2D.js';
import { POINTWISE_REGION_2D, setPointwiseRegions2D } from '../../gpuRuntime/pointwiseRegion2D.js';

export const FS_THRESHOLD_2D = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_source;
uniform int u_mode;           // 0 = binary, 1 = tozero
uniform int u_complexMode;    // 0 = magnitude, 1 = independent
uniform int u_absolute;       // 0 = raw value, 1 = |value| for comparison
uniform int u_invert;         // 0 = normal, 1 = invert pass/fail
${POINTWISE_REGION_2D}
out vec4 outColor;
${MAGNITUDE_CUTOFF_GLSL}

bool missing(float value) {
    return (floatBitsToUint(value) & 0x7fffffffu) > 0x7f800000u;
}

bool nonpositiveCutoff() {
    return u_cutoffBits == 0u || (u_cutoffBits >> 31u) != 0u;
}

float thresholdComponent(float value) {
    bool above;
    if (missing(value)) {
        if (u_absolute == 0 || !nonpositiveCutoff()) return value;
        above = true;
    } else {
        above = passesComponent(u_absolute == 1 ? abs(value) : value);
    }
    return above != (u_invert == 1) ? (u_mode == 0 ? 1.0 : value) : 0.0;
}

void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) {
        outColor = vec4(0.0);
        return;
    }

    vec4 src = texelFetch(u_source, data + u_inputOrigin, 0);

    if (u_complexMode == 1) {
        outColor = vec4(thresholdComponent(src.r), thresholdComponent(src.g), 0.0, 1.0);
        return;
    }

    bool above;
    if (missing(src.r) || missing(src.g)) {
        above = nonpositiveCutoff() || passesComponent(abs(src.r)) || passesComponent(abs(src.g));
        if (!above) {
            float unknown = uintBitsToFloat(0x7fc00000u);
            // A known zero is zero whether the unmeasured sample passes or fails.
            uvec2 bits = floatBitsToUint(src.rg) & 0x7fffffffu;
            float re = u_mode != 0 && bits.x == 0u ? 0.0 : unknown;
            float im = u_mode == 0 || bits.y == 0u ? 0.0 : unknown;
            outColor = vec4(re, im, 0.0, 1.0);
            return;
        }
    } else {
        above = passesMagnitude(src.rg);
    }
    vec2 passed = u_mode == 0 ? vec2(1.0, 0.0) : src.rg;
    outColor = vec4(above != (u_invert == 1) ? passed : vec2(0.0), 0.0, 1.0);
}
`;

function setThresholdUniforms(gl, prog, input, output, params) {
  setPointwiseRegions2D(gl, prog, input, output);
  setThresholdCutoff(gl, prog.locs, params.threshold, params.complexMode === 'magnitude');
  gl.uniform1i(prog.locs.u_mode, params.mode === 'tozero' ? 1 : 0);
  gl.uniform1i(prog.locs.u_complexMode, params.complexMode === 'independent' ? 1 : 0);
  gl.uniform1i(prog.locs.u_absolute, params.absolute ? 1 : 0);
  gl.uniform1i(prog.locs.u_invert, params.invert ? 1 : 0);
}

export class Threshold2DOp {
  static getOutputIsImagOnly(input, params = {}) {
    if (input?.isImagOnly !== true) return false;
    if (params.mode === 'tozero') return true;
    if ((params.complexMode ?? 'independent') !== 'independent') return false;
    const zeroPasses = 0 >= (params.threshold ?? 0.5);
    return params.invert ? zeroPasses : !zeroPasses;
  }

  static getOutputIsRealOnly(input, params = {}) {
    const binary = (params.mode ?? 'binary') !== 'tozero';
    const independent = (params.complexMode ?? 'independent') === 'independent';
    if (binary && !independent) return true;
    if (input?.isRealOnly !== true) return false;
    if (!binary) return true;
    // Independent binary thresholding also maps the known zero imaginary input.
    const zeroPasses = 0 >= (params.threshold ?? 0.5);
    return params.invert ? zeroPasses : !zeroPasses;
  }

  constructor(params = {}) {
    this.params = {
      threshold: params.threshold ?? 0.5,
      mode: params.mode ?? 'binary',
      complexMode: params.complexMode ?? 'independent',
      absolute: params.absolute ?? true,
      invert: params.invert ?? false,
    };
    validateThresholdParameters(this.params);
  }

  execute(inputAcc, outputAcc) {
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_THRESHOLD_2D, setThresholdUniforms, this.params);
  }

  /**
   * DANGEROUS ALTERNATIVE CODEPATH: existing array adapter for mixed OpenCV
   * domain batching. Match the GPU definition; remove when that executor no
   * longer consumes arrays. This is not a drag/release precision split.
   */
  executeOpenCV(realIn, imagIn, rows, cols) {
    const length = rows * cols;
    const output = { real: new Float64Array(length), imag: new Float64Array(length) };
    thresholdSamplesInto(realIn, imagIn, output, this.params);
    return output;
  }

  getParams() { return { ...this.params }; }

  setParams(params) {
    this.params = updateThresholdParameters(this.params, params);
  }

  static getOutputDisplayInfo(inputRange, params = {}, inputIsComplex = false) {
    const hasInputRange = Number.isFinite(inputRange?.minVal) && Number.isFinite(inputRange?.maxVal);
    const minIn = hasInputRange ? inputRange.minVal : -1;
    const maxIn = hasInputRange ? inputRange.maxVal : 1;
    const threshold = params.threshold ?? 0.5;
    const mode = params.mode ?? 'binary';
    const complexMode = params.complexMode ?? 'independent';
    const absolute = params.absolute ?? true;
    const invert = params.invert ?? false;
    const maxAbs = Math.max(Math.abs(minIn), Math.abs(maxIn));
    // Component extrema bound |z| by sqrt(2) times the largest component.
    // They are not themselves magnitude extrema for a complex input.
    const maxMagnitude = maxAbs * (inputIsComplex ? Math.SQRT2 : 1);
    const definitelyAllZero = hasInputRange && !invert && (
      complexMode === 'magnitude'
        ? threshold > maxMagnitude
        : (absolute ? threshold > maxAbs : threshold > Math.max(0, maxIn))
    );

    if (definitelyAllZero) {
      return {
        minVal: 0,
        maxVal: 1,
        isRealOnly: true,
        hasImagData: false,
        isAllZero: true,
      };
    }

    if (mode === 'tozero') {
      const hasImagData = !!inputIsComplex;
      return {
        minVal: Math.min(0, minIn),
        maxVal: Math.max(0, maxIn),
        isRealOnly: !hasImagData,
        hasImagData,
        isAllZero: false,
      };
    }

    const hasImagData = !Threshold2DOp.getOutputIsRealOnly({ isRealOnly: !inputIsComplex }, params);
    return {
      minVal: 0,
      maxVal: 1,
      isRealOnly: !hasImagData,
      hasImagData,
      isAllZero: false,
    };
  }

  static getOutputRange(inputRange, params, input = {}) {
    // To-zero preserves passing values, which need not lie in [-1, 1].
    if (params?.mode === 'tozero' && !inputRange) return null;
    const inputIsComplex = input.isRealOnly !== true;
    return Threshold2DOp.getOutputDisplayInfo(inputRange, params, inputIsComplex);
  }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'threshold',
      name: 'Threshold',
      symbol: 'T(f)',
      description: 'Binary or to-zero threshold',
      category: 'Nonlinear',
      mathDefinition: 'T(v) = \\begin{cases} 1 & |v| \\geq t \\\\ 0 & |v| < t \\end{cases}',
      getMathDefinition: params => thresholdLessonDefinition(params, 2),
      complexNote: 'In independent mode, v is one component. In magnitude mode, z is the whole complex sample.',
      parameters: [
        {
          name: 'threshold',
          displayName: 'Threshold',
          type: 'number',
          default: 0.5,
          step: 0.05,
        },
        {
          name: 'mode',
          displayName: 'Mode',
          type: 'select',
          options: [
            { value: 'binary', label: 'Binary (0 or 1)' },
            { value: 'tozero', label: 'To-zero (pass or zero)' },
          ],
          default: 'binary',
        },
        {
          name: 'absolute',
          displayName: 'Absolute',
          visibleWhen: thresholdsComponents,
          type: 'boolean',
          default: true,
          description: 'Use |value|',
        },
        {
          name: 'invert',
          displayName: 'Invert',
          type: 'boolean',
          default: false,
          description: 'Swap pass/fail',
        },
        {
          name: 'complexMode',
          displayName: 'Complex',
          type: 'select',
          options: [
            { value: 'magnitude', label: 'Magnitude' },
            { value: 'independent', label: 'Real/Imag independently' },
          ],
          default: 'independent',
        },
      ],
    };
  }
}
