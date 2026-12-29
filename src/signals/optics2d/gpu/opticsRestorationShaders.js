import { SCALED_COMPLEX_GLSL } from '../../../gpuRuntime/scaledComplexGLSL.js';
import { projectAmplitudeInto } from '../phaseRetrieval.js';
import { wienerMultiply, rlRatio, regularizationError, RL_RATIO_FLOOR } from '../restorationMath.js';
import { scaledSpectrumPower } from '../detectorNpsDefinition.js';
import { detectorDqeCalibration, detectorDqeValue } from '../detectorDqeDefinition.js';
/**
 * opticsRestorationShaders.js - GPU fragment-shader sources + uniform contracts
 * for the pointwise steps of the restoration / detector-analysis operations,
 * plus a pure-JS `referenceEval` per shader (test oracle). These compose with
 * the existing GPU 2D FFT just like the propagation shaders.
 *
 *   Wiener:       FFT(blur), FFT(psf) -> wiener multiply -> IFFT
 *   4f / Abbe:    complex multiply of a spectrum by a pupil
 *   Gerchberg-Saxton: setMagnitude (replace amplitude, keep phase)
 *   Richardson-Lucy:  ratio (g / (u (*) h)) between two real textures
 *   NPS:          |spectrum|^2 scaled
 *   DQE:          dbar^2 MTF^2 / (qbar NPS)
 *
 * Complex textures carry real in R, imag in G. Real textures use R.
 */

// DANGEROUS ALTERNATIVE CODEPATH: retained GPU-resident restoration primitives,
// not a second live deconvolution operation. They avoid readbacks in an eventual
// texture pipeline. Scalar adapters share active kernels; compiled math is
// independently checked in deconvolution-audit. Float32 representability applies.
// Remove these adapters when a shared restoration backend consumes textures.
// --- Wiener filter ---------------------------------------------------------

export const wienerFilterShader = {
  shaderType: 'opticsWiener',
  uniforms: ['u_K'],
  fragmentSource: `#version 300 es
precision highp float;
uniform sampler2D u_spectrum;
uniform sampler2D u_psfTex;
uniform float u_K;
in vec2 v_uv;
out vec4 outColor;

void main() {
  vec2 g = texture(u_spectrum, v_uv).rg;
  vec2 h = texture(u_psfTex, v_uv).rg;
  float rootK = sqrt(u_K);
  float scale = max(max(abs(h.x), abs(h.y)), rootK);
  if (scale == 0.0) { outColor = vec4(0.0); return; }
  vec2 v = h / scale;
  float k = rootK / scale;
  vec2 gain = (v / (dot(v, v) + k * k)) / scale;
  float wr = gain.x * g.x + gain.y * g.y;
  float wi = gain.x * g.y - gain.y * g.x;
  outColor = vec4(wr, wi, 0.0, 1.0);
}
`,
  getShaderParams(params = {}) {
    const K = params.K ?? 1e-3;
    const error = regularizationError(K);
    if (error || !Number.isFinite(Math.fround(K)) || (K > 0 && Math.fround(K) === 0)) throw new RangeError(error ?? 'Wiener K is outside the GPU float range');
    return { u_K: K };
  },
  // referenceEval(gr, gi, hr, hi, { K }) -> { re, im }
  referenceEval(gr, gi, hr, hi, params = {}) {
    const K = params.K ?? 1e-3;
    const error = regularizationError(K);
    if (error) throw new RangeError(error);
    return wienerMultiply(gr, gi, hr, hi, K);
  },
};

// DANGEROUS ALTERNATIVE CODEPATH: retained resident-GPU pipeline primitive,
// not the active 4f array/WASM implementation. It avoids readback when composing
// GPU spectra. Both complex channels are independently checked by
// four-f-contract-audit.js; referenceEval alone is not independent evidence.
// Remove this adapter if future optics pipelines use the generic binary op.
// --- Complex multiply (4f pupil / Abbe pupil) ------------------------------

export const complexMultiplyShader = {
  shaderType: 'opticsComplexMultiply',
  uniforms: [],
  fragmentSource: `#version 300 es
precision highp float;
uniform sampler2D u_inputTex;
uniform sampler2D u_otherTex;
in vec2 v_uv;
out vec4 outColor;

void main() {
  vec2 a = texture(u_inputTex, v_uv).rg;
  vec2 b = texture(u_otherTex, v_uv).rg;
  outColor = vec4(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x, 0.0, 1.0);
}
`,
  getShaderParams() {
    return {};
  },
  // referenceEval(ar, ai, br, bi) -> { re, im }
  referenceEval(ar, ai, br, bi) {
    return { re: ar * br - ai * bi, im: ar * bi + ai * br };
  },
};

// DANGEROUS ALTERNATIVE CODEPATH: retained texture-resident amplitude projection,
// not the registered Phase Retrieval solver. It avoids readback for development
// texture pipelines. The scalar adapter uses the audited live projection; the
// compiled shader is checked separately by phase-retrieval-audit.js. Finite
// nonnegative target amplitudes and normal Float32 channels are required.
// --- Set magnitude (Gerchberg-Saxton amplitude / Fourier constraint) -------

export const setMagnitudeShader = {
  shaderType: 'opticsSetMagnitude',
  uniforms: [],
  fragmentSource: `#version 300 es
precision highp float;
uniform sampler2D u_inputTex;
uniform sampler2D u_magTex;
in vec2 v_uv;
out vec4 outColor;
${SCALED_COMPLEX_GLSL}
void main() {
  vec2 f = texture(u_inputTex, v_uv).rg;
  float scale = max(abs(f.x), abs(f.y));
  float target = texture(u_magTex, v_uv).r;
  vec2 direction = scale > 0.0 ? scaleComplex(f, scale) : vec2(1.0, 0.0);
  vec2 o = (direction / length(direction)) * target;
  outColor = vec4(o, 0.0, 1.0);
}
`,
  getShaderParams() {
    return {};
  },
  // referenceEval(fr, fi, targetMag) -> { re, im }
  referenceEval(fr, fi, targetMag) {
    const re = Float64Array.of(fr), im = Float64Array.of(fi);
    projectAmplitudeInto(re, im, Float64Array.of(targetMag));
    return { re: re[0], im: im[0] };
  },
};

// DANGEROUS ALTERNATIVE CODEPATH: same retained GPU primitive scope as Wiener
// above. Both real textures must be scaled by the common observed-image peak;
// epsilon is relative to that peak, matching the active RL loop. Real-only
// output uses R; G is zero. Remove with a shared texture restoration backend.
// --- Ratio (Richardson-Lucy) ----------------------------------------------

export const ratioShader = {
  shaderType: 'opticsRatio',
  uniforms: ['u_eps'],
  fragmentSource: `#version 300 es
precision highp float;
uniform sampler2D u_numTex;
uniform sampler2D u_denomTex;
uniform float u_eps;
in vec2 v_uv;
out vec4 outColor;

void main() {
  float num = texture(u_numTex, v_uv).r;
  float den = texture(u_denomTex, v_uv).r;
  float v = num == 0.0 ? 0.0 : num / max(den, u_eps);
  outColor = vec4(v, 0.0, 0.0, 1.0);
}
`,
  getShaderParams(params = {}) {
    const eps = params.eps ?? RL_RATIO_FLOOR;
    if (!Number.isFinite(eps) || eps <= 0 || !Number.isFinite(Math.fround(eps)) || Math.fround(eps) === 0) throw new RangeError('RL ratio floor must be positive and representable on the GPU');
    return { u_eps: eps };
  },
  // referenceEval(num, denom, { eps }) -> number
  referenceEval(num, denom, params = {}) {
    return rlRatio(num, denom, params.eps ?? RL_RATIO_FLOOR);
  },
};

// DANGEROUS ALTERNATIVE CODEPATH: retained pointwise power for GPU-resident
// spectra. The live NPS operation uses computeNPS's shared WASM transform.
// Scalar reference delegates to its audited power kernel; detector-nps-audit
// compiles this shader independently, including scale compensation and G=0.
// Remove this adapter when a canonical texture NPS pipeline owns this step.
// --- Noise power spectrum (pointwise) --------------------------------------

export const npsShader = {
  shaderType: 'opticsNPS',
  uniforms: ['u_logScale', 'u_zeroScale'],
  fragmentSource: `#version 300 es
precision highp float;
uniform sampler2D u_inputTex;
uniform float u_logScale;
uniform float u_zeroScale;
in vec2 v_uv;
out vec4 outColor;

void main() {
  vec2 s = texture(u_inputTex, v_uv).rg;
  float peak = max(abs(s.x), abs(s.y));
  float v = 0.0;
  if (peak > 0.0 && u_zeroScale == 0.0) {
    vec2 normalized = s / peak;
    v = exp(u_logScale + 2.0 * log(peak) + log(dot(normalized, normalized)));
  }
  outColor = vec4(v, 0.0, 0.0, 1.0);
}
`,
  getShaderParams(params = {}) {
    const scale = params.scale ?? 1;
    if (!Number.isFinite(scale) || scale < 0) throw new RangeError('NPS power scale must be finite and nonnegative');
    return { u_logScale: scale > 0 ? Math.log(scale) : 0, u_zeroScale: scale === 0 ? 1 : 0 };
  },
  // referenceEval(re, im, { scale }) -> number
  referenceEval(re, im, params = {}) {
    const scale = params.scale ?? 1;
    if (!Number.isFinite(scale) || scale < 0) throw new RangeError('NPS power scale must be finite and nonnegative');
    return scale === 0 ? 0 : scaledSpectrumPower(re, im, Math.log(scale));
  },
};

// DANGEROUS ALTERNATIVE CODEPATH: retained GPU-resident DQE primitive, not the
// registered array operation. Valid textures contain finite nonnegative MTF/NPS
// on one grid. Scalar reference shares the live audited kernel; actual compiled
// coverage is detector-dqe-audit.js. Remove with a canonical texture DQE backend.
// --- Detective quantum efficiency (pointwise) ------------------------------

export const dqeShader = {
  shaderType: 'opticsDQE',
  uniforms: ['u_logFactor', 'u_zeroSignal'],
  fragmentSource: `#version 300 es
precision highp float;
uniform sampler2D u_mtfTex;
uniform sampler2D u_npsTex;
uniform float u_logFactor;
uniform float u_zeroSignal;
in vec2 v_uv;
out vec4 outColor;

void main() {
  float mtf = texture(u_mtfTex, v_uv).r;
  float nps = texture(u_npsTex, v_uv).r;
  float v = (nps > 0.0 && mtf > 0.0 && u_zeroSignal == 0.0)
    ? exp(u_logFactor + 2.0 * log(mtf) - log(nps)) : 0.0;
  outColor = vec4(v, 0.0, 0.0, 1.0);
}
`,
  getShaderParams(params = {}) {
    const { meanSignal, quanta } = detectorDqeCalibration(params);
    return meanSignal === 0 ? { u_logFactor: 0, u_zeroSignal: 1 }
      : { u_logFactor: 2 * Math.log(meanSignal) - Math.log(quanta), u_zeroSignal: 0 };
  },
  // referenceEval(mtf, nps, { meanSignal, quanta }) -> number
  referenceEval(mtf, nps, params = {}) {
    return detectorDqeValue(mtf, nps, detectorDqeCalibration(params));
  },
};

export const OPTICS_RESTORATION_SHADERS = {
  opticsWiener: wienerFilterShader,
  opticsComplexMultiply: complexMultiplyShader,
  opticsSetMagnitude: setMagnitudeShader,
  opticsRatio: ratioShader,
  opticsNPS: npsShader,
  opticsDQE: dqeShader,
};
