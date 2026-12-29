import { REDUCED_PHASOR_GLSL, NORMALIZED_SINC_GLSL } from '../../../gpuRuntime/reducedPhasorGLSL.js';
import { sampleMean } from '../../sampleStatistics.js';
import { binningShape } from '../detectorBinning.js';
import { pixelApertureMTF, quantizationRange, quantizedSample } from '../detectorSamplingDefinition.js';
/**
 * opticsDisplayDetectorShaders.js - GPU fragment-shader sources + uniform
 * contracts for detector operations, plus pure-JS
 * `referenceEval` adapters to the shared audited math (not independent oracles).
 * DANGEROUS ALTERNATIVE CODEPATH: retained development primitives for already
 * GPU-resident fields. Native detector sampling uses the shared FFT array path.
 * Independently test these Float32 kernels; remove them if those development
 * callers are retired. No drag/release alternative is used by the app.
 *
 * Three shapes:
 *   - Elementwise texture transforms (quantize): sample
 *     `u_inputTex.r` at v_uv and map to an output value. Global constants
 *     (reference, max, min/range) are passed as uniforms; the host computes them
 *     with a full reduction (allowed display-range work).
 *   - Frequency-grid pointwise (pixel-aperture MTF): sample frequency textures
 *     `u_fxTex` / `u_fyTex` and evaluate |sinc(fx p) sinc(fy p)|.
 *   - Box-filter downsample (pixel binning): average a bin x bin neighborhood.
 *
 * referenceEval signatures vary per shader and are documented at each entry.
 */

const ELEMENTWISE_HEADER = `#version 300 es
precision highp float;
uniform highp sampler2D u_inputTex;
in vec2 v_uv;
out vec4 outColor;
`;

function elementwise(uniformDecls, body, extra = '') {
  return `${ELEMENTWISE_HEADER}${uniformDecls}${extra}
void main() {
  float v = texture(u_inputTex, v_uv).r;
${body}
  outColor = vec4(outVal, 0.0, 0.0, 1.0);
}
`;
}

// --- quantize --------------------------------------------------------------

export const quantizeShader = {
  shaderType: 'opticsQuantize',
  uniforms: ['u_levels', 'u_min', 'u_range', 'u_inverseScale', 'u_midpoint', 'u_midpointRule'],
  fragmentSource: elementwise(
    `uniform float u_levels;
uniform float u_min;
uniform float u_range;
uniform float u_inverseScale;
uniform float u_midpoint;
uniform float u_midpointRule;
`,
    `  float t = clamp((v * u_inverseScale - u_min) / u_range, 0.0, 1.0);
  float scaled = t * u_levels;
  float lower = floor(scaled);
  // Adding 0.5 first can round an already integral 24-bit Float32 value up.
  float outVal = lower + step(0.5, scaled - lower);
  if (u_midpointRule != 0.0) {
    bool above = v > u_midpoint || (v == u_midpoint && u_midpointRule > 0.0);
    float halfCount = (u_levels + 1.0) * 0.5;
    outVal = above ? max(outVal, halfCount) : min(outVal, halfCount - 1.0);
  }`
  ),
  getShaderParams(params = {}) {
    const q = quantizationRange(params.bits ?? 8, params.min ?? 0, params.max ?? 1);
    if (![q.min, q.range].every(v => Number.isFinite(Math.fround(v))) || q.range < 2 ** -126)
      throw new RangeError('GPU quantization limits must fit Float32 with a normal range');
    const midpoint = Math.fround(q.midpoint);
    const up = midpoint > q.midpoint || (midpoint === q.midpoint && q.roundUpAtMidpoint);
    return { u_levels: q.levels, u_min: q.min, u_range: q.range, u_inverseScale: 1 / q.scale,
      u_midpoint: midpoint, u_midpointRule: q.flat ? 0 : up ? 1 : -1 };
  },
  // The host supplies explicit limits from its authoritative full-range reduction.
  referenceEval(value, params = {}) {
    return quantizedSample(value, quantizationRange(params.bits ?? 8, params.min ?? 0, params.max ?? 1));
  },
};

// --- pixel-aperture MTF ----------------------------------------------------

export const pixelMTFShader = {
  shaderType: 'opticsPixelMTF',
  uniforms: ['u_pitchX', 'u_pitchY'],
  fragmentSource: `#version 300 es
precision highp float;
uniform highp sampler2D u_fxTex;
uniform highp sampler2D u_fyTex;
uniform float u_pitchX;
uniform float u_pitchY;
in vec2 v_uv;
out vec4 outColor;

${REDUCED_PHASOR_GLSL}
${NORMALIZED_SINC_GLSL}

void main() {
  float fx = texture(u_fxTex, v_uv).r;
  float fy = texture(u_fyTex, v_uv).r;
  float m = abs(normalizedSinc(fx * u_pitchX)) * abs(normalizedSinc(fy * u_pitchY));
  outColor = vec4(m, 0.0, 0.0, 1.0);
}
`,
  getShaderParams(params = {}) {
    return { u_pitchX: params.pitchX ?? 1, u_pitchY: params.pitchY ?? params.pitchX ?? 1 };
  },
  // referenceEval(fx, fy, { pitchX, pitchY })
  referenceEval(fx, fy, params = {}) {
    const widthX = params.pitchX ?? 1;
    return pixelApertureMTF(fx, fy, widthX, params.pitchY ?? widthX);
  },
};

// --- pixel binning (box-filter downsample) ---------------------------------

export const binningShader = {
  shaderType: 'opticsBinning',
  uniforms: ['u_bin', 'u_texelX', 'u_texelY', 'u_outputCols', 'u_outputRows'],
  fragmentSource: `#version 300 es
precision highp float;
uniform sampler2D u_inputTex;
uniform float u_bin;
uniform float u_texelX;
uniform float u_texelY;
uniform float u_outputCols;
uniform float u_outputRows;
in vec2 v_uv;
out vec4 outColor;

void main() {
  float n = u_bin;
  vec2 cell = floor(v_uv * vec2(u_outputCols, u_outputRows));
  // Anchor complete blocks at the input origin; do not stretch the output grid
  // over incomplete edge pixels when the dimensions are not divisible by n.
  vec2 base = (cell * n + 0.5) * vec2(u_texelX, u_texelY);
  float scale = 0.0;
  for (int dy = 0; dy < 64; dy++) {
    if (float(dy) >= n) break;
    for (int dx = 0; dx < 64; dx++) {
      if (float(dx) >= n) break;
      scale = max(scale, abs(texture(u_inputTex, base + vec2(float(dx) * u_texelX, float(dy) * u_texelY)).r));
    }
  }
  if (scale == 0.0) { outColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  float maximum = scale;
  // Some GPUs implement division with a reciprocal that flushes subnormals.
  // Keep that reciprocal normal even at the largest/smallest normal input.
  scale = clamp(scale, exp2(-120.0), exp2(120.0));
  float bound = maximum / scale;
  float s = 0.0;
  for (int dy = 0; dy < 64; dy++) {
    if (float(dy) >= n) break;
    for (int dx = 0; dx < 64; dx++) {
      if (float(dx) >= n) break;
      s += texture(u_inputTex, base + vec2(float(dx) * u_texelX, float(dy) * u_texelY)).r / scale;
    }
  }
  // The exact mean cannot exceed the largest input magnitude.
  float mean = clamp(s / (n * n), -bound, bound) * scale;
  outColor = vec4(mean, 0.0, 0.0, 1.0);
}
`,
  getShaderParams(params = {}, dims = {}) {
    const bin = params.bin ?? 2;
    const shape = binningShape(dims.inRows, dims.inCols, bin);
    if (bin > 64) throw new RangeError('GPU binning supports factors through 64');
    return {
      u_bin: bin,
      u_texelX: 1 / dims.inCols,
      u_texelY: 1 / dims.inRows,
      u_outputCols: shape.cols,
      u_outputRows: shape.rows,
    };
  },
  // referenceEval(blockSamples: number[]) -> mean
  referenceEval(blockSamples) {
    if (!blockSamples?.length) throw new RangeError('A binning block cannot be empty');
    if (!blockSamples.every(Number.isFinite)) throw new RangeError('Binning requires finite samples');
    return sampleMean(blockSamples);
  },
};

export const OPTICS_DISPLAY_DETECTOR_SHADERS = {
  opticsQuantize: quantizeShader,
  opticsPixelMTF: pixelMTFShader,
  opticsBinning: binningShader,
};
