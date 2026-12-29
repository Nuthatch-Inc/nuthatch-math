/**
 * Normalize2DOp - Normalize a 2D signal to unit energy or unit peak
 *
 * GPU op: shared GPU scalar reduction for the normalization factor, then GPU shader scaling.
 *
 * Two modes:
 * - 'energy': Divide by L2 norm → Σ|f_out|² = 1
 * - 'peak': Divide by max |f| → max magnitude = 1
 */

import { NormalizeOp } from '../../signals/operations/unary/NormalizeOp.js';
import { canDrawUnaryTexture2D, drawUnaryTexture2D } from '../util/drawUnaryTexture2D.js';
import { POINTWISE_REGION_2D, setPointwiseRegions2D } from '../../gpuRuntime/pointwiseRegion2D.js';
import { SCALED_RATIO_GLSL } from '../../gpuRuntime/scaledRatioGLSL.js';
import { OP2D_REDUCTION_PERF_DEBUG } from '../../debug.js';
import {
  GPU_REDUCE_SCALED_ENERGY,
  GPU_REDUCE_SCALED_PEAK,
  reducePairGpu,
} from '../util/gpuScalarReduction2D.js';
import { normalizeLessonDefinition, normalizeNote, normalizeParameters } from '../../signals/operations/sampleReductionEquations.js';
import { normalizationMode } from '../../signals/operations/normalizationDivisors.js';

const normalizeFactorCache = new WeakMap();
const normalizePerfState = {
  bucketStart: 0,
  counts: new Map(),
  maxMs: new Map(),
};

function formatPerfMap(map, formatValue = (value) => value) {
  if (!map || map.size === 0) return 'none';
  return Array.from(map.entries()).map(([key, value]) => `${key}=${formatValue(value)}`).join(' ');
}

function flushNormalizePerf(now = performance.now(), force = false) {
  if (!OP2D_REDUCTION_PERF_DEBUG || normalizePerfState.bucketStart === 0) return;
  const elapsed = Math.round(now - normalizePerfState.bucketStart);
  if (!force && elapsed < 1000) return;
  if (normalizePerfState.counts.size > 0 || normalizePerfState.maxMs.size > 0) {
    console.log(
      `[Reduction2D Perf] op=normalize ${elapsed}ms ` +
      `counts{${formatPerfMap(normalizePerfState.counts)}} ` +
      `max{${formatPerfMap(normalizePerfState.maxMs, (value) => `${value.toFixed(2)}ms`)}}`
    );
  }
  normalizePerfState.counts.clear();
  normalizePerfState.maxMs.clear();
  normalizePerfState.bucketStart = now;
}

function recordNormalizePerf(label, ms = null) {
  if (!OP2D_REDUCTION_PERF_DEBUG) return;
  const now = performance.now();
  if (normalizePerfState.bucketStart === 0) normalizePerfState.bucketStart = now;
  normalizePerfState.counts.set(label, (normalizePerfState.counts.get(label) || 0) + 1);
  if (ms !== null && Number.isFinite(ms)) {
    normalizePerfState.maxMs.set(label, Math.max(normalizePerfState.maxMs.get(label) || 0, ms));
  }
  flushNormalizePerf(now);
}

// Reuse Scale2DOp's shader pattern but with computed factor
// DANGEROUS ALTERNATIVE CODEPATH: Float32 GPU counterpart of the audited
// Float64 operation used by mixed array chains below. Keep for GPU-resident
// inputs; actual backend parity is checked by sample-reductions-contract-audit.js.
export const FS_NORMALIZE_2D = `#version 300 es
precision highp float;
uniform sampler2D u_source;
uniform float u_factor;
uniform float u_scale;
${POINTWISE_REGION_2D}
out vec4 outColor;
${SCALED_RATIO_GLSL}

float normalizeComponent(float value) {
    // A tiny component beside a large peak may need a subnormal result.
    // Keep the ratio and its final multiplication normal until storage.
    highp uint exponent = (floatBitsToUint(value) >> 23u) & 255u;
    bool lift = exponent + 64u < (floatBitsToUint(u_scale) >> 23u);
    float normalized = scaledRatio(lift ? scaleUp32(value) : value, u_scale) * u_factor;
    return lift ? scaleDown32(normalized) : normalized;
}

void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) {
        outColor = vec4(0.0);
        return;
    }

    vec4 src = texelFetch(u_source, data + u_inputOrigin, 0);
    outColor = vec4(normalizeComponent(src.r), normalizeComponent(src.g), 0.0, 1.0);
}
`;

function setNormalizeUniforms(gl, prog, input, output, factor) {
  setPointwiseRegions2D(gl, prog, input, output);
  gl.uniform1f(prog.locs.u_factor, factor.inverseNorm);
  gl.uniform1f(prog.locs.u_scale, factor.scale);
}

export class Normalize2DOp {
  constructor(params = {}) {
    this.params = {
      mode: normalizationMode(params.mode),
    };
  }

  /**
   * Compute the normalization factor from input data.
   * Uses shared GPU scalar reduction with a one-pixel readback.
   */
  _computeFactor(inputAcc, compare = null) {
    if (this.params.mode !== 'energy' && this.params.mode !== 'peak') {
      throw new Error(`Unsupported normalization mode: ${this.params.mode}`);
    }
    const dimX = inputAcc.dimX || inputAcc.width;
    const dimY = inputAcc.dimY || inputAcc.height;
    const dataVersion = inputAcc.dataVersion ?? -1;
    const cachedByKey = normalizeFactorCache.get(inputAcc);
    const sameFrame = cachedByKey && cachedByKey.dataVersion === dataVersion &&
      cachedByKey.dimX === dimX && cachedByKey.dimY === dimY &&
      cachedByKey.width === inputAcc.width && cachedByKey.height === inputAcc.height &&
      cachedByKey.zeroCentered === inputAcc.zeroCentered &&
      cachedByKey.texture === inputAcc.accumTexture && cachedByKey.gl === inputAcc.gl;
    const cached = sameFrame ? cachedByKey.factors.get(this.params.mode) : undefined;
    // A cached scalar says nothing about a newly supplied second field.
    if (!compare && cached !== undefined) {
      recordNormalizePerf(`cacheHit.${this.params.mode}`);
      return cached;
    }

    const totalStart = OP2D_REDUCTION_PERF_DEBUG ? performance.now() : 0;
    const reduceStart = OP2D_REDUCTION_PERF_DEBUG ? performance.now() : 0;
    const reduced = reducePairGpu(inputAcc, this.params.mode === 'peak'
      ? GPU_REDUCE_SCALED_PEAK : GPU_REDUCE_SCALED_ENERGY, compare);
    if (!reduced) return null;
    const factor = { scale: reduced.real || 1, inverseNorm: reduced.imag > 0 ? 1 / Math.sqrt(reduced.imag) : 1 };
    if (reduced.uniquePeak) factor.uniquePeak = true;
    if (reduced.taps) factor.taps = reduced.taps;
    recordNormalizePerf(`gpuReduce.${this.params.mode}`, OP2D_REDUCTION_PERF_DEBUG ? performance.now() - reduceStart : null);
    // Only the current frame's modes are reusable; never retain frame history.
    const nextCachedByKey = sameFrame ? cachedByKey : {
      dataVersion, dimX, dimY, width: inputAcc.width, height: inputAcc.height,
      zeroCentered: inputAcc.zeroCentered, texture: inputAcc.accumTexture,
      gl: inputAcc.gl, factors: new Map(),
    };
    nextCachedByKey.factors.set(this.params.mode, factor);
    normalizeFactorCache.set(inputAcc, nextCachedByKey);
    recordNormalizePerf('cacheMiss');
    recordNormalizePerf('total', OP2D_REDUCTION_PERF_DEBUG ? performance.now() - totalStart : null);
    return compare ? { ...factor, equal: reduced.equal } : factor;
  }

  /** Natural log of the divisor used by execute; shares its current-frame cache. */
  getLogDivisor(inputAcc) {
    const factor = this._computeFactor(inputAcc);
    return factor ? Math.log(factor.scale) - Math.log(factor.inverseNorm) : null;
  }

  // The normalized reference and its scalar must describe the same reduction.
  executeWithFactor(inputAcc, outputAcc, compare = null) {
    if (!canDrawUnaryTexture2D(inputAcc, outputAcc)) return null;
    const factor = this._computeFactor(inputAcc, compare);
    if (!factor || !drawUnaryTexture2D(inputAcc, outputAcc, FS_NORMALIZE_2D, setNormalizeUniforms, factor)) return null;
    return factor;
  }

  execute(inputAcc, outputAcc) {
    return !!this.executeWithFactor(inputAcc, outputAcc);
  }

  // DANGEROUS ALTERNATIVE CODEPATH: mixed array-domain chains retain Float64
  // arrays to avoid transfers. Delegate to the audited 1D operation; the GPU
  // kernel is required for GPU-resident inputs. Remove if array chaining ends.
  executeOpenCV(realIn, imagIn, rows, cols) {
    if (realIn.length !== rows * cols || imagIn.length !== rows * cols) {
      throw new Error('Pointwise 2D channels must match rows × columns.');
    }
    const { real, imag } = new NormalizeOp(this.params).execute({ real: realIn, imag: imagIn });
    return { real, imag };
  }

  getParams() { return { ...this.params }; }

  setParams(params) {
    if (params.mode !== undefined) this.params = { mode: normalizationMode(params.mode) };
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
      id: 'normalize',
      name: 'Normalize',
      symbol: 'norm(f)',
      description: 'Normalize signal to unit energy or unit peak magnitude',
      category: 'Math',
      mathDefinition: normalizeLessonDefinition(),
      getMathDefinition: normalizeLessonDefinition,
      complexNote: normalizeNote,
      parameters: normalizeParameters(),
    };
  }
}
