import { WebGLSignalAccumulator } from '../../WebGLSignalAccumulator.js';
import { ContextResourceCache } from '../../gpuRuntime/ContextResourceCache.js';
import { getSignalTextureRegion } from '../../gpuRuntime/readSignalRegion.js';
import { fftOutputOrigin2D } from '../../signals/coordinateOrder2D.js';
import { gpuFFT2D, getGpuFFTNormalizationScale } from '../../fft/gpu-fft2d.js';
import { circularTransformLength } from '../../signals/fftDimension.js';
import { OP2D_CONV_CORR_DEBUG } from '../../debug.js';
import { VS_QUAD_PASSTHROUGH } from '../../shaders/common.js';
import {
  GPU_REDUCE_SCALED_ENERGY,
  GPU_REDUCE_SUM_REAL_IMAG,
  reducePairGpu,
} from './gpuScalarReduction2D.js';

import { POINTWISE_REGION_2D, setPointwiseRegions2D } from '../../gpuRuntime/pointwiseRegion2D.js';
import { Normalize2DOp } from '../unary/Normalize2DOp.js';
import { finishAutocorrelation2D } from './finishAutocorrelation2D.js';

const energyNormalizer = new Normalize2DOp({ mode: 'energy' });

// Each lane carries the complex spectrum of one real field. Form the
// two Hermitian products separately so an exactly empty or very weak
// output plane is not recovered by cancellation of the other plane.
const FS_MULTIPLY = `#version 300 es
precision highp float;
uniform highp sampler2D u_texA;
uniform highp sampler2D u_texB;
uniform bool u_correlate;
in vec2 v_uv;
out vec4 outColor;
vec2 product(vec2 a, vec2 b) {
    return a.x * b + a.y * vec2(-b.y, b.x);
}
void main() {
    vec4 a = texture(u_texA, v_uv);
    vec4 b = texture(u_texB, v_uv);
    // Conjugating the reference spectrum conjugates both component
    // spectra and also negates the coefficient of the imaginary one.
    if (u_correlate) b = vec4(b.r, -b.g, -b.b, b.a);
    outColor = vec4(product(a.rg, b.rg) - product(a.ba, b.ba),
                    product(a.ba, b.rg) + product(a.rg, b.ba));
}`;

const FS_SCALE_COMPLEX = `#version 300 es
precision highp float;
uniform sampler2D u_source;
uniform vec2 u_factor;
${POINTWISE_REGION_2D}
out vec4 outColor;

void main() {
    ivec2 p = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, u_logicalSize))) {
        outColor = vec4(0.0); return;
    }
    vec4 src = texelFetch(u_source, p + u_inputOrigin, 0);
    outColor = vec4(src.r * u_factor.r - src.g * u_factor.g,
                    src.r * u_factor.g + src.g * u_factor.r, 0.0, 1.0);
}`;

const multiplyProgByGL = new ContextResourceCache();
const scaleProgByGL = new ContextResourceCache();

const scratchByGL = new ContextResourceCache(disposeScratch);

export function disposeConvolutionScratch(gl) {
  scratchByGL.delete(gl);
}

const convCorrPerf = {
  bucketStart: 0,
  scenario: '',
  counts: Object.create(null),
  maxMs: Object.create(null),
  lastAKey: null,
  lastBKey: null,
};

function roundMs(value) {
  return Number.isFinite(value) ? Math.round(value * 10) / 10 : 0;
}

function sourceKey(acc) {
  const source = acc._op2dFftSource;
  if (source && source.version === acc.dataVersion) return source.key;
  return `acc:${acc.id}:v${acc.dataVersion}`;
}

// Versions are local to a source. Require matching storage, placement
// and interpretation, just as when reusing its forward FFT.
function sameSource(a, b) {
  if (a === b) return true;
  const x = a._op2dFftSource, y = b._op2dFftSource;
  return x && y && x.version === a.dataVersion && y.version === b.dataVersion
    && typeof x.key === 'string' && x.key === y.key;
}

function formatPerfMap(map, suffix = '') {
  const entries = Object.entries(map);
  if (entries.length === 0) return 'none';
  return entries.map(([key, value]) => `${key}=${value}${suffix}`).join(' ');
}

function flushConvCorrPerf(now = performance.now()) {
  if (!OP2D_CONV_CORR_DEBUG || convCorrPerf.bucketStart === 0) return;
  const elapsed = now - convCorrPerf.bucketStart;
  console.log(
    `[ConvCorr2D Perf] bucket ${convCorrPerf.scenario} ${Math.round(elapsed)}ms ` +
    `counts{${formatPerfMap(convCorrPerf.counts)}} max{${formatPerfMap(convCorrPerf.maxMs, 'ms')}}`
  );
  convCorrPerf.bucketStart = 0;
  convCorrPerf.scenario = '';
  convCorrPerf.counts = Object.create(null);
  convCorrPerf.maxMs = Object.create(null);
}

function recordConvCorrPerf(scenario, countKey, ms = null) {
  if (!OP2D_CONV_CORR_DEBUG) return;
  const now = performance.now();
  if (convCorrPerf.bucketStart === 0 || convCorrPerf.scenario !== scenario) {
    flushConvCorrPerf(now);
    convCorrPerf.bucketStart = now;
    convCorrPerf.scenario = scenario;
  } else if (now - convCorrPerf.bucketStart >= 1000) {
    flushConvCorrPerf(now);
    convCorrPerf.bucketStart = now;
    convCorrPerf.scenario = scenario;
  }
  convCorrPerf.counts[countKey] = (convCorrPerf.counts[countKey] || 0) + 1;
  if (Number.isFinite(ms)) {
    convCorrPerf.maxMs[countKey] = Math.max(convCorrPerf.maxMs[countKey] || 0, roundMs(ms));
  }
}

function recordOperandReuseScenario(op, normalize, dimX, dimY, inputAccA, inputAccB) {
  if (!OP2D_CONV_CORR_DEBUG) return '';
  const aKey = sourceKey(inputAccA);
  const bKey = sourceKey(inputAccB);
  const aSame = convCorrPerf.lastAKey === aKey;
  const bSame = convCorrPerf.lastBKey === bKey;
  convCorrPerf.lastAKey = aKey;
  convCorrPerf.lastBKey = bKey;
  const scenario =
    `op=${op} normalize=${normalize} dims=${dimX}x${dimY} ` +
    `aSame=${aSame ? 1 : 0} bSame=${bSame ? 1 : 0}`;
  recordConvCorrPerf(scenario, `operand.${aSame ? 'aSame' : 'aChanged'}.${bSame ? 'bSame' : 'bChanged'}`);
  return scenario;
}

function timeConvCorr(scenario, key, fn) {
  if (!OP2D_CONV_CORR_DEBUG) return fn();
  const t0 = performance.now();
  const result = fn();
  recordConvCorrPerf(scenario, key, performance.now() - t0);
  return result;
}

function makeFftCacheKey(label, inputAcc, dimX, dimY, zeroCentered, transformKey) {
  return [
    'fft',
    label,
    `${dimX}x${dimY}`,
    zeroCentered ? 'zc1' : 'zc0',
    transformKey,
    sourceKey(inputAcc),
  ].join(':');
}

function hasCachedFft(scratch, keyName, key, fftAcc) {
  return scratch?.[keyName] === key && !!fftAcc?.accumTexture && fftAcc.dataVersion > 0;
}

function getSpectrum(scratch, label, source, normalization, zeroCentered, scenario, comparison) {
  const { dimX, dimY, workX, workY, padded, fftInput, normalized } = scratch;
  const cacheKey = makeFftCacheKey(label, source, dimX, dimY, zeroCentered, normalization);
  const keyName = label === 'A' ? 'fftAKey' : 'fftBKey';
  const target = label === 'A' ? scratch.fftA : scratch.fftB;
  if (hasCachedFft(scratch, keyName, cacheKey, target)) {
    recordConvCorrPerf(scenario, label + '.cacheHit');
    return true;
  }
  recordConvCorrPerf(scenario, label + '.cacheMiss');
  // The reference multiplier and its spectrum must be invalidated together.
  scratch[keyName] = null;
  scratch.equalNormalized = false;
  let spatial = source;
  if (normalization === 'complex-sum') {
    if (!normalizeComplexSum(source, scratch)) return false;
    spatial = normalized;
  } else if (normalization === 'energy') {
    if (!normalizeOperandEnergy(source, scratch, label, comparison)) return false;
    spatial = normalized;
  }
  // The FFT uses both operands for ping-pong. A raw source must survive it.
  if (spatial === source || padded) {
    timeConvCorr(scenario, 'copy' + label, () => copyComplexAccumulator(spatial, fftInput));
    spatial = fftInput;
  }
  const ok = timeConvCorr(scenario, 'fft' + label, () => gpuFFT2D(spatial, target, workX, workY, {
    zeroCentered: !padded && zeroCentered,
    normalize: 'none',
    productPlanes: true,
  }));
  if (ok) scratch[keyName] = cacheKey;
  return ok;
}

const transformBuffers = ['fftInput', 'fftA', 'fftB', 'spectrum'];
const operandBuffers = ['normalized', 'scaleTemp'];
const allBuffers = [...transformBuffers, ...operandBuffers];

function ensureScratch(output, dimX, dimY) {
  const gl = output.gl;
  let scratch = scratchByGL.get(gl);
  if (!scratch || scratch.dimX !== dimX || scratch.dimY !== dimY) {
    const workX = circularTransformLength(dimX), workY = circularTransformLength(dimY);
    const padded = workX !== dimX || workY !== dimY;
    if (padded) {
      // The four FFT textures and two logical textures store RGBA32F.
      // Bound new padded allocations by the same 192 MiB used for a window's results.
      const bytes = 16 * (transformBuffers.length * workX * workY + operandBuffers.length * dimX * dimY);
      if (bytes > 192 * 1024 ** 2 || Math.max(workX, workY) > gl.getParameter(gl.MAX_TEXTURE_SIZE)) {
        throw new RangeError('The circular FFT for ' + dimX + ' × ' + dimY +
          ' exceeds the GPU workspace limit. Reduce the dimensions or use a power of two on each axis.');
      }
    }
    scratch ??= {};
    let complete = false;
    try {
      for (const key of allBuffers) {
        if (!scratch[key]) {
          const acc = new WebGLSignalAccumulator({ sharedContext: output });
          scratch[key] = acc;
          if (!acc.init()) return null;
          acc.allowNonSquare = true;
        }
        const acc = scratch[key];
        if (transformBuffers.includes(key)) acc.resize(workX, workY);
        else acc.resize(dimX, dimY);
        if (!acc.isSupported || acc.contextLost) return null;
      }
      Object.assign(scratch, { dimX, dimY, workX, workY, padded, fftAKey: null, fftBKey: null });
      scratchByGL.set(gl, scratch);
      complete = true;
    } finally {
      if (!complete) {
        if (scratchByGL.get(gl)) scratchByGL.delete(gl);
        else disposeScratch(scratch);
      }
    }
  }

  for (const key of allBuffers) scratch[key].setZeroCentered(output.zeroCentered ?? true);
  return scratch;
}

function disposeScratch(scratch) {
  for (const key of allBuffers) scratch[key]?.dispose();
}

function copyComplexAccumulator(srcAcc, dstAcc) {
  // Zero at the bottom left of the logical region, regardless of square
  // presentation margins. Explicit placement preserves an enlarged target.
  const placement = { offsetX: 0, offsetY: 0 };
  dstAcc.computeRealImagFrom(srcAcc, { polar: false, placement, zeroCentered: dstAcc.zeroCentered });
}

function setOutputRangeScale(outputAcc, scale, source) {
  outputAcc._op2dRangeScale = Number.isFinite(scale) ? scale : undefined;
  outputAcc._op2dRangeScaleSource = source;
}

function getScaleProg(acc) {
  let prog = scaleProgByGL.get(acc.gl);
  if (!prog) {
    prog = acc.createProgram(VS_QUAD_PASSTHROUGH, FS_SCALE_COMPLEX);
    scaleProgByGL.set(acc.gl, prog);
  }
  return prog;
}

function scaleComplexAccumulator(srcAcc, dstAcc, scale, imagScale = 0) {
  if (!srcAcc?.gl || !dstAcc?.gl || srcAcc.gl !== dstAcc.gl || srcAcc.contextLost || dstAcc.contextLost) {
    return false;
  }
  if (!Number.isFinite(scale) || !Number.isFinite(imagScale)) return false;
  const gl = dstAcc.gl;
  const prog = getScaleProg(dstAcc);
  if (!prog || !srcAcc.accumTexture) return false;

  const dimX = srcAcc.dimX || srcAcc.width;
  const dimY = srcAcc.dimY || srcAcc.height;
  if (dstAcc.dimX !== dimX || dstAcc.dimY !== dimY) {
    dstAcc.resize(dimX, dimY);
  }

  gl.bindFramebuffer(gl.FRAMEBUFFER, dstAcc.fbo);
  gl.viewport(0, 0, dstAcc.width, dstAcc.height);
  gl.disable(gl.BLEND);
  gl.colorMask(true, true, true, true);
  gl.useProgram(prog.handle);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, srcAcc.accumTexture);
  gl.uniform1i(prog.locs.u_source, 0);
  setPointwiseRegions2D(gl, prog, srcAcc, dstAcc);
  gl.uniform2f(prog.locs.u_factor, scale, imagScale);
  dstAcc.drawQuad(prog);
  dstAcc.dataVersion++;
  return true;
}

function scaleOutputInPlace(outputAcc, scratch, scale) {
  if (Math.abs(scale - 1) < 1e-12) return true;
  if (!scaleComplexAccumulator(outputAcc, scratch.scaleTemp, scale)) return false;
  copyComplexAccumulator(scratch.scaleTemp, outputAcc);
  return true;
}

function multiplySpectra(fftA, fftB, spectrum, correlate) {
  const gl = spectrum.gl;
  let prog = multiplyProgByGL.get(gl);
  if (!prog) {
    prog = spectrum.createProgram(VS_QUAD_PASSTHROUGH, FS_MULTIPLY);
    multiplyProgByGL.set(gl, prog);
  }
  if (!prog || !fftA?.accumTexture || !fftB?.accumTexture || !spectrum?.fbo) {
    return false;
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, spectrum.fbo);
  gl.viewport(0, 0, spectrum.width, spectrum.height);
  gl.disable(gl.BLEND);
  gl.colorMask(true, true, true, true);
  gl.useProgram(prog.handle);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, fftA.accumTexture);
  gl.uniform1i(prog.locs.u_texA, 0);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, fftB.accumTexture);
  gl.uniform1i(prog.locs.u_texB, 1);
  gl.uniform1i(prog.locs.u_correlate, correlate ? 1 : 0);
  spectrum.drawQuad(prog);
  spectrum.dataVersion++;
  return true;
}

// Reuse the factors of the actual GPU normalization with each cached FFT.
function normalizeOperandEnergy(source, scratch, label, comparison) {
  // Check both actual source textures in the first energy reduction
  // already needed for this pair. Either operand may be the cache miss.
  const other = comparison && comparison.equal === undefined
    ? (label === 'A' ? comparison.b : comparison.a) : null;
  const factor = energyNormalizer.executeWithFactor(source, scratch.normalized, other);
  if (!factor) return false;
  if (other) comparison.equal = factor.equal;
  const inverseNorm = Math.fround(factor.inverseNorm) / factor.scale;
  if (label === 'A') {
    scratch.signalScale = inverseNorm;
    scratch.uniquePeak = factor.uniquePeak;
  } else scratch.referenceScale = { real: inverseNorm, imag: 0 };
  return true;
}

function normalizeComplexSum(source, scratch) {
  const { normalized, scaleTemp: temp } = scratch;
  if (!normalizeOperandEnergy(source, scratch, 'B')) return false;
  const sum = reducePairGpu(normalized, GPU_REDUCE_SUM_REAL_IMAG);
  if (!sum) return false;
  const magnitude = Math.hypot(sum.real, sum.imag);
  // A unit-energy vector has L1 <= sqrt(N). Below reduction roundoff the sum
  // is unresolved; distinguish the all-zero vector from cancellation.
  const roundoff = 32 * 2 ** -23 * Math.sqrt(normalized.dimX * normalized.dimY);
  if (magnitude <= roundoff) {
    const energy = reducePairGpu(normalized, GPU_REDUCE_SCALED_ENERGY);
    if (!energy) return false;
    if (energy.real === 0) return true;
    throw new RangeError('Cannot normalize a nonzero filter with zero or unresolved sum. Choose None.');
  }
  const denominator = sum.real * sum.real + sum.imag * sum.imag;
  const real = Math.fround(sum.real / denominator), imag = Math.fround(-sum.imag / denominator);
  if (!scaleComplexAccumulator(normalized, temp, real, imag)) return false;
  const energyScale = scratch.referenceScale.real;
  scratch.referenceScale = { real: energyScale * real, imag: energyScale * imag };
  copyComplexAccumulator(temp, normalized);
  return true;
}

const FS_FOLD_PERIOD = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_source;
uniform ivec2 u_size;
uniform ivec2 u_outputOrigin;
uniform ivec2 u_shift;
uniform bool u_correlate;
uniform float u_scale;
out vec4 outColor;

void main() {
    ivec2 pixel = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(pixel, ivec2(0))) || any(greaterThanEqual(pixel, u_size))) {
        outColor = vec4(0.0); return;
    }
    ivec2 p = (pixel + u_shift) % u_size;
    ivec2 work = textureSize(u_source, 0);
    // Convolution occupies 0..2L-2. Correlation occupies 1-L..L-1,
    // with negative lags stored at the end of the inverse FFT.
    ivec2 tail = u_correlate ? p + (work - u_size) : p + u_size;
    bvec2 extra = u_correlate ? greaterThan(p, ivec2(0)) : lessThan(p, u_size - 1);
    bool x = (work.x > u_size.x) && extra.x;
    bool y = (work.y > u_size.y) && extra.y;
    vec2 z = texelFetch(u_source, p, 0).rg;
    if (x) z += texelFetch(u_source, ivec2(tail.x,p.y), 0).rg;
    if (y) z += texelFetch(u_source, ivec2(p.x,tail.y), 0).rg;
    if (x && y) z += texelFetch(u_source, tail, 0).rg;
    outColor = vec4(z * u_scale, 0.0, 1.0);
}`;

const foldProgram = new ContextResourceCache();

function foldCircularResult(source, output, origin, correlate, scale) {
  const gl = output.gl;
  let prog = foldProgram.get(gl);
  if (!prog) {
    prog = output.createProgram(VS_QUAD_PASSTHROUGH, FS_FOLD_PERIOD);
    if (!prog) return false;
    foldProgram.set(gl, prog);
  }
  const { x, y, width, height } = getSignalTextureRegion(output);
  gl.bindFramebuffer(gl.FRAMEBUFFER, output.fbo);
  gl.viewport(0, 0, output.width, output.height);
  gl.disable(gl.BLEND);
  gl.colorMask(true, true, true, true);
  gl.useProgram(prog.handle);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, source.accumTexture);
  gl.uniform1i(prog.locs.u_source, 0);
  gl.uniform2i(prog.locs.u_size, width, height);
  gl.uniform2i(prog.locs.u_outputOrigin, x, y);
  // In raw framebuffer order, convolution reads at pixel + origin.
  // The common origin cancels in correlation, which reads at pixel - origin.
  gl.uniform2i(prog.locs.u_shift, correlate ? width - origin.x : origin.x,
    correlate ? height - origin.y : origin.y);
  gl.uniform1i(prog.locs.u_correlate, correlate ? 1 : 0);
  gl.uniform1f(prog.locs.u_scale, scale);
  output.drawQuad(prog);
  output._op2dSliceCoordinateMode = 'display';
  output.dataVersion++;
  return true;
}

function circularFilter(operationId, a, b, output, {
  zeroCentered = true, yAxisMode = 'math',
  normalize = operationId === 'convolve' ? 'filter-standard' : 'reference-energy',
  ifftNormalize = 'n',
}) {
  if (!a?.gl || b?.gl !== a.gl || output?.gl !== a.gl) return false;
  if (a.contextLost || b.contextLost || output.contextLost) return false;
  const dimX = output.dimX || output.width;
  const dimY = output.dimY || output.height;
  const totalStart = OP2D_CONV_CORR_DEBUG ? performance.now() : 0;
  const scratch = ensureScratch(output, dimX, dimY);
  if (!scratch) return false;

  const { fftA, fftB, spectrum, padded, workX, workY } = scratch;
  const scenario = recordOperandReuseScenario(operationId, normalize, dimX, dimY, a, b);
  const correlate = operationId === 'correlate';
  const projection = normalize === 'output-projection';
  const normalizeA = projection || normalize === 'output-coefficient';
  const reference = normalize === 'filter-standard' ? 'complex-sum'
    : normalizeA || normalize === 'reference-energy' ? 'energy' : 'raw';
  const sharedSource = sameSource(a, b);
  const signal = normalizeA ? 'energy' : 'raw';
  const sharedSpectrum = sharedSource && signal === reference;
  const comparison = normalizeA && !sharedSource ? { a, b } : null;
  if (!getSpectrum(scratch, 'A', a, signal, zeroCentered, scenario, comparison)) return false;
  if (sharedSpectrum) {
    // The old B texture did not participate in this pair. A later return
    // to a distinct B must also refresh the pair's equality decision.
    scratch.fftBKey = null;
  } else if (!getSpectrum(scratch, 'B', b, reference, zeroCentered, scenario, comparison)) return false;
  if (comparison?.equal !== undefined) scratch.equalNormalized = comparison.equal;
  if (!timeConvCorr(scenario, correlate ? 'conjMultiply' : 'multiply',
    () => multiplySpectra(fftA, sharedSpectrum ? fftA : fftB, spectrum, correlate))) return false;

  const count = dimX * dimY;
  // Restore ||A||/||B|| to obtain (A ⋆ B)/||B||². Both forward
  // transforms still see unit-energy operands, even for very weak signals.
  const referenceScale = sharedSpectrum ? scratch.signalScale : scratch.referenceScale?.real;
  const postScale = projection ? referenceScale / scratch.signalScale
    : normalize === 'output-standard' ? 1 / count
    : normalize === 'output-energy' ? 1 / Math.sqrt(count) : 1;
  const origin = fftOutputOrigin2D(dimX, dimY, zeroCentered, yAxisMode);
  // The native FFT caches both operands in Math order. Correlation cancels
  // a common shift. Convolution doubles it, so corner Image needs row +1.
  const outputOrigin = correlate ? origin
    : !zeroCentered && yAxisMode === 'image' ? { x: 0, y: 1 % dimY } : undefined;
  const self = correlate && (sharedSource || (normalizeA && scratch.equalNormalized));
  const target = self ? scratch.scaleTemp : output;
  const inverse = padded ? scratch.fftInput : target;
  const ok = timeConvCorr(scenario, 'ifft', () => gpuFFT2D(spectrum, inverse, workX, workY, {
    zeroCentered: !padded && zeroCentered,
    outputOrigin: padded ? undefined : outputOrigin,
    normalize: padded ? 'n' : ifftNormalize,
    inverse: true,
    productPlanes: true,
  }));
  if (!ok) return false;
  // A large ratio can exceed the range of a shader uniform even when
  // individual correlation values fit. Factor out exact powers of two.
  if (!Number.isFinite(postScale)) return false;
  const firstScale = Math.min(postScale, 2 ** 120);
  const rangeScale = getGpuFFTNormalizationScale(dimX, dimY, ifftNormalize) * firstScale;
  if (padded) {
    // Undo the FFT length in the inverse. User normalization uses the
    // authored sample count and can be fused with the final fold.
    if (!foldCircularResult(inverse, target, origin, correlate, count * rangeScale)) return false;
  }
  if (self) {
    if (!finishAutocorrelation2D(target, output, origin, normalizeA ? a : null, {
      scale: padded ? 1 : firstScale, uniquePeak: scratch.uniquePeak,
    })) return false;
  } else if (!padded && !scaleOutputInPlace(output, scratch, firstScale)) return false;
  for (let applied = firstScale; applied < postScale; applied *= 2 ** 120) {
    if (!scaleOutputInPlace(output, scratch, Math.min(2 ** 120, postScale / applied))) return false;
  }

  output._op2dMatrixReference = normalize === 'output-coefficient' ? null : {
    operationId, normalize, zeroCentered, yAxisMode,
    scale: projection ? { real: referenceScale ** 2, imag: 0 }
      : reference === 'raw' ? { real: postScale, imag: 0 } : scratch.referenceScale,
  };
  setOutputRangeScale(output, reference === 'raw' ? rangeScale : undefined, operationId + ':' + normalize);
  recordConvCorrPerf(scenario, 'total', performance.now() - totalStart);
  return true;
}

export function convolve2DGpu(a, b, output, options = {}) {
  return circularFilter('convolve', a, b, output, options);
}

export function correlate2DGpu(a, b, output, options = {}) {
  return circularFilter('correlate', a, b, output, options);
}
