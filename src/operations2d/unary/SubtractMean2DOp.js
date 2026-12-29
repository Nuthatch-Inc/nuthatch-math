/**
 * SubtractMean2DOp - Subtract the mean from a 2D signal
 *
 * GPU op: shared GPU scalar reduction for real/imag means, then GPU shader subtraction.
 * Computes mean of real and imaginary parts independently.
 * Result has zero mean (DC component removed).
 */

import { SubtractMeanOp } from '../../signals/operations/unary/SubtractMeanOp.js';
import { COMPENSATED_ADD_GLSL } from '../../gpuRuntime/compensatedAddGLSL.js';
import { canDrawUnaryTexture2D, drawUnaryTexture2D } from '../util/drawUnaryTexture2D.js';
import { POINTWISE_REGION_2D, setPointwiseRegions2D } from '../../gpuRuntime/pointwiseRegion2D.js';
import { OP2D_REDUCTION_PERF_DEBUG } from '../../debug.js';
import { reduceMeanOffsetsGpu } from '../util/gpuScalarReduction2D.js';

const subtractMeanCache = new WeakMap();
const subtractMeanPerfState = {
  bucketStart: 0,
  counts: new Map(),
  maxMs: new Map(),
};

function formatPerfMap(map, formatValue = (value) => value) {
  if (!map || map.size === 0) return 'none';
  return Array.from(map.entries()).map(([key, value]) => `${key}=${formatValue(value)}`).join(' ');
}

function flushSubtractMeanPerf(now = performance.now(), force = false) {
  if (!OP2D_REDUCTION_PERF_DEBUG || subtractMeanPerfState.bucketStart === 0) return;
  const elapsed = Math.round(now - subtractMeanPerfState.bucketStart);
  if (!force && elapsed < 1000) return;
  if (subtractMeanPerfState.counts.size > 0 || subtractMeanPerfState.maxMs.size > 0) {
    console.log(
      `[Reduction2D Perf] op=subtractMean ${elapsed}ms ` +
      `counts{${formatPerfMap(subtractMeanPerfState.counts)}} ` +
      `max{${formatPerfMap(subtractMeanPerfState.maxMs, (value) => `${value.toFixed(2)}ms`)}}`
    );
  }
  subtractMeanPerfState.counts.clear();
  subtractMeanPerfState.maxMs.clear();
  subtractMeanPerfState.bucketStart = now;
}

function recordSubtractMeanPerf(label, ms = null) {
  if (!OP2D_REDUCTION_PERF_DEBUG) return;
  const now = performance.now();
  if (subtractMeanPerfState.bucketStart === 0) subtractMeanPerfState.bucketStart = now;
  subtractMeanPerfState.counts.set(label, (subtractMeanPerfState.counts.get(label) || 0) + 1);
  if (ms !== null && Number.isFinite(ms)) {
    subtractMeanPerfState.maxMs.set(label, Math.max(subtractMeanPerfState.maxMs.get(label) || 0, ms));
  }
  flushSubtractMeanPerf(now);
}

export const FS_SUBTRACT_MEAN_2D = `#version 300 es
precision highp float;
uniform sampler2D u_source;
uniform vec2 u_meanOrigin;
uniform vec2 u_meanScale;
uniform vec2 u_meanOffset;
uniform vec2 u_meanRemainder;
${POINTWISE_REGION_2D}
${COMPENSATED_ADD_GLSL}
out vec4 outColor;

void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_logicalSize))) {
        outColor = vec4(0.0);
        return;
    }

    vec4 src = texelFetch(u_source, data + u_inputOrigin, 0);
    // A nonzero origin is the channel minimum, so the difference is nonnegative.
    // abs keeps Metal from folding the two uniforms into one rounded mean.
    vec2 shifted = mix(src.rg, abs(src.rg - u_meanOrigin), notEqual(u_meanOrigin, vec2(0.0)));
    vec2 scaled = shifted * u_meanScale;
    vec2 residual;
    vec2 rounded = compensatedAdd(scaled, -u_meanOffset, residual);
    // Preserve the fraction of a mean such as 1/3 until the pixel rounds.
    bvec2 refine = bvec2(u_meanRemainder.x != 0.0 && !isinf(rounded.x),
                         u_meanRemainder.y != 0.0 && !isinf(rounded.y));
    vec2 centered = mix(rounded, rounded + (residual - u_meanRemainder), refine) / u_meanScale;
    // If scaling a large pixel overflowed, this tiny mean cannot move it by one ulp.
    vec2 result = mix(centered, shifted, isinf(scaled));
    // An undefined mean makes every residual in its channel undefined.
    result = mix(result, vec2(uintBitsToFloat(0x7fc00000u)), equal(u_meanScale, vec2(0.0)));
    outColor = vec4(result, 0.0, 1.0);
}
`;

function offsetScale(offset) {
  if (!Number.isFinite(offset)) return 0;
  const magnitude = Math.abs(offset);
  return magnitude && magnitude < 2 ** -60 ? 2 ** Math.min(120, -Math.floor(Math.log2(magnitude))) : 1;
}

function setSubtractMeanUniforms(gl, prog, input, output, mean) {
  setPointwiseRegions2D(gl, prog, input, output);
  gl.uniform2f(prog.locs.u_meanOrigin, mean.origin.real, mean.origin.imag);
  // Keep the low part of a small mean in the normal range on graphics
  // backends that flush subnormals before addition.
  const realScale = offsetScale(mean.offsets.real), imagScale = offsetScale(mean.offsets.imag);
  const real = mean.offsets.real * realScale, imag = mean.offsets.imag * imagScale;
  gl.uniform2f(prog.locs.u_meanScale, realScale, imagScale);
  gl.uniform2f(prog.locs.u_meanOffset, real, imag);
  gl.uniform2f(prog.locs.u_meanRemainder, real - Math.fround(real), imag - Math.fround(imag));
}

export class SubtractMean2DOp {
  constructor(params = {}) {
    this.params = {};
  }

  /**
   * Compute mean of real and imaginary parts from GPU data.
   * Cache the channel origins and mean offsets for this input revision.
   */
  _computeMean(inputAcc) {
    const dimX = inputAcc.dimX || inputAcc.width;
    const dimY = inputAcc.dimY || inputAcc.height;
    const dataVersion = inputAcc.dataVersion ?? -1;
    const cached = subtractMeanCache.get(inputAcc);
    if (
      cached &&
      cached.dataVersion === dataVersion &&
      cached.dimX === dimX &&
      cached.dimY === dimY && cached.width === inputAcc.width &&
      cached.height === inputAcc.height && cached.zeroCentered === inputAcc.zeroCentered &&
      cached.texture === inputAcc.accumTexture && cached.gl === inputAcc.gl
    ) {
      recordSubtractMeanPerf('cacheHit');
      return cached.mean;
    }

    const totalStart = OP2D_REDUCTION_PERF_DEBUG ? performance.now() : 0;
    const reduceStart = OP2D_REDUCTION_PERF_DEBUG ? performance.now() : 0;
    const mean = reduceMeanOffsetsGpu(inputAcc);
    recordSubtractMeanPerf('gpuReduce.mean', OP2D_REDUCTION_PERF_DEBUG ? performance.now() - reduceStart : null);
    if (!mean) return null;
    subtractMeanCache.set(inputAcc, {
      dataVersion,
      dimX,
      dimY,
      width: inputAcc.width, height: inputAcc.height, zeroCentered: inputAcc.zeroCentered,
      texture: inputAcc.accumTexture, gl: inputAcc.gl,
      mean,
    });
    recordSubtractMeanPerf('cacheMiss');
    recordSubtractMeanPerf('total', OP2D_REDUCTION_PERF_DEBUG ? performance.now() - totalStart : null);
    return mean;
  }

  execute(inputAcc, outputAcc) {
    if (!canDrawUnaryTexture2D(inputAcc, outputAcc)) return false;
    const mean = this._computeMean(inputAcc);
    if (!mean) return false;
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_SUBTRACT_MEAN_2D, setSubtractMeanUniforms, mean);
  }

  // DANGEROUS ALTERNATIVE CODEPATH: mixed array-domain chains retain Float64
  // arrays to avoid transfers. Delegate to the audited 1D operation; the GPU
  // kernel is required for GPU-resident inputs. Remove if array chaining ends.
  executeOpenCV(realIn, imagIn, rows, cols) {
    if (realIn.length !== rows * cols || imagIn.length !== rows * cols) {
      throw new Error('Pointwise 2D channels must match rows × columns.');
    }
    const { real, imag } = new SubtractMeanOp(this.params).execute({ real: realIn, imag: imagIn });
    return { real, imag };
  }

  getParams() { return {}; }
  setParams() {}

  static getOutputIsRealOnly(input) {
    return input?.isRealOnly === true;
  }

  static getOutputIsImagOnly(input) {
    return input?.isImagOnly === true;
  }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'subtractMean',
      name: 'Subtract Mean',
      symbol: 'f−μ',
      description: 'Subtract the mean value (remove DC component)',
      category: 'Arithmetic',
      mathDefinition: 'f - \\mu_f = f[x,y] - \\frac{1}{N}\\sum f',
      parameters: [],
    };
  }
}
