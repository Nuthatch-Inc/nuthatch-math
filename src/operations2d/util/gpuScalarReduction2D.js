import { WebGLSignalAccumulator } from '../../WebGLSignalAccumulator.js';
import { ContextResourceCache } from '../../gpuRuntime/ContextResourceCache.js';
import { SCALED_RATIO_GLSL } from '../../gpuRuntime/scaledRatioGLSL.js';
import { COMPENSATED_ADD_GLSL } from '../../gpuRuntime/compensatedAddGLSL.js';
import { NONFINITE_MAGNITUDE_GLSL } from '../../gpuRuntime/nonfiniteMagnitudeGLSL.js';
import { getSignalTextureRegion } from '../../gpuRuntime/readSignalRegion.js';
import { VS_QUAD_PASSTHROUGH } from '../../shaders/common.js';

export const GPU_REDUCE_SUM_REAL = 0;
export const GPU_REDUCE_ENERGY = 1;
export const GPU_REDUCE_MAX_MAGNITUDE = 2;
export const GPU_REDUCE_SUM_REAL_IMAG = 3;
export const GPU_REDUCE_MIN_MAX_REAL = 4;
export const GPU_REDUCE_MIN_MAX_REAL_IMAG = 5;

const GPU_REDUCE_MIN_MAX_PAIR = 6;
export const GPU_REDUCE_SCALED_ENERGY = 7;
export const GPU_REDUCE_SCALED_PEAK = 8;
const GPU_REDUCE_SCALED_ENERGY_PAIR = 9;
const GPU_REDUCE_SCALED_PEAK_PAIR = 10;
export const GPU_REDUCE_MEAN_REAL_IMAG = 11;
const GPU_REDUCE_COMPENSATED_SUM_PAIR = 12;
const GPU_REDUCE_CHANNEL_RANGES = 13;

const REDUCE_BLOCK_SIZE = 4;

const FS_REDUCE_BLOCK = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_source;
uniform highp sampler2D u_other;
uniform ivec2 u_otherOrigin;
uniform int u_srcW;
uniform int u_srcH;
uniform int u_srcX;
uniform int u_srcY;
uniform int u_mode;
uniform bool u_displayRange;
uniform vec2 u_meanOrigin;
uniform vec2 u_meanScale;
out vec4 outColor;
${SCALED_RATIO_GLSL}
${COMPENSATED_ADD_GLSL}
${NONFINITE_MAGNITUDE_GLSL}

// Compare finite components in their stored order, including subnormal
// values on GPUs that flush them to zero. The two signed zeros compare equal.
int componentOrder(float value) {
    int bits = floatBitsToInt(value);
    return bits < 0 ? -(bits & 0x7fffffff) : bits;
}
float componentValue(int order) {
    return uintBitsToFloat(uint(abs(order)) | (order < 0 ? 0x80000000u : 0u));
}

vec2 valueAt(vec4 v) {
    if (u_mode == 1) {
        return vec2(v.r * v.r + v.g * v.g, 0.0);
    }
    if (u_mode == 3) {
        return v.rg;
    }
    return vec2(v.r, 0.0);
}

void main() {
    ivec2 outCoord = ivec2(gl_FragCoord.xy);
    ivec2 base = outCoord * 4;
    vec2 sum = vec2(0.0);
    vec2 minima = vec2(0.0);
    vec2 maxima = vec2(0.0);
    bool hasValue = false;
    uint normScale = 0u;
    int rangeLow = 0, rangeHigh = 0;
    float normSum = 0.0;
    float peakCount = 0.0;
    vec2 taps = vec2(0.0);
    bool different = false;
    vec2 meanCorrection = vec2(0.0);

    for (int y = 0; y < 4; y++) {
        for (int x = 0; x < 4; x++) {
            ivec2 p = base + ivec2(x, y);
            if (p.x < 0 || p.y < 0 || p.x >= u_srcW || p.y >= u_srcH) {
                continue;
            }
            vec4 rawValue = texelFetch(u_source, p + ivec2(u_srcX, u_srcY), 0);
            // GPU counterpart of the compensated sample mean. RG carries
            // the leading sums and BA the signed amounts they rounded away.
            if (u_mode == 11 || u_mode == 12) {
                vec2 value = u_mode == 11 ? (rawValue.rg - u_meanOrigin) * u_meanScale : rawValue.rg;
                vec2 residual;
                sum = compensatedAdd(sum, value, residual);
                meanCorrection += residual;
                if (u_mode == 12) meanCorrection += rawValue.ba;
                continue;
            }
            if (u_mode >= 7 && u_mode <= 10) {
                // A global norm needs every sample. Carry a failed tile through
                // subsequent reductions before max() can hide a missing lane.
                if (nonfiniteMagnitudeBits(rawValue.rg) != 0u) {
                    outColor = vec4(uintBitsToFloat(0x7f800000u), 0.0, 0.0, 1.0);
                    return;
                }
                // Positive magnitudes sort by their unsigned Float32 words.
                uvec2 magnitude = floatBitsToUint(rawValue.rg) & 0x7fffffffu;
                uint sampleScale = magnitude.x;
                float sampleSum = rawValue.g;
                // Normalized correlation can receive two separate textures
                // for the same field. The spare blue lane records any
                // difference on the aligned grid, with no tolerance.
                if (u_mode == 7 && u_otherOrigin.x >= 0) {
                    vec2 other = texelFetch(u_other, p + u_otherOrigin, 0).rg;
                    different = different || componentOrder(rawValue.r) != componentOrder(other.r)
                        || componentOrder(rawValue.g) != componentOrder(other.g);
                } else if (u_mode == 9) {
                    different = different || rawValue.b != 0.0;
                }
                if (u_displayRange) {
                    // Display uses BA for the component range.
                    vec2 pair = u_mode == 8 ? rawValue.rg : rawValue.ba;
                    int a = componentOrder(pair.x), b = componentOrder(pair.y);
                    int low = min(a, b), high = max(a, b);
                    rangeLow = hasValue ? min(rangeLow, low) : low;
                    rangeHigh = hasValue ? max(rangeHigh, high) : high;
                    hasValue = true;
                } else if ((u_mode == 8 || u_mode == 10) && taps.x >= 0.0) {
                    // BA keeps up to two one-based sample positions. Zero
                    // means empty, −1 means dense. The supported 2^24 pixels
                    // fit exactly. Check stored bits, including subnormals.
                    vec2 part = rawValue.ba;
                    if (u_mode == 8) {
                        if ((magnitude.x | magnitude.y) == 0u) part = vec2(0.0);
                        else {
                            int site = p.y * u_srcW + p.x + 1;
                            part = vec2(site <= 16777216 ? float(site) : -1.0, 0.0);
                        }
                    }
                    if (part.x != 0.0) {
                        if (taps.x == 0.0) taps = part;
                        else if (part.x > 0.0 && taps.y == 0.0 && part.y == 0.0) taps.y = part.x;
                        else taps.x = -1.0;
                    }
                }
                if (u_mode == 7 || u_mode == 8) {
                    sampleScale = max(magnitude.x, magnitude.y);
                    float scale = uintBitsToFloat(sampleScale);
                    vec2 normalized = sampleScale == 0u ? vec2(0.0) : vec2(scaledRatio(rawValue.r, scale), scaledRatio(rawValue.g, scale));
                    sampleSum = dot(normalized, normalized);
                }
                // The last energy lane counts pixels attaining the largest
                // component in either channel. A single one rules out repeats.
                if ((u_mode == 7 || u_mode == 9) && sampleScale >= normScale) {
                    float count = u_mode == 7 ? 1.0 : rawValue.a;
                    peakCount = sampleScale > normScale ? count : peakCount + count;
                }
                uint nextScale = max(normScale, sampleScale);
                if (nextScale != 0u) {
                    float a = scaledRatio(uintBitsToFloat(normScale), uintBitsToFloat(nextScale));
                    float b = scaledRatio(uintBitsToFloat(sampleScale), uintBitsToFloat(nextScale));
                    float previous = normSum * a * a;
                    float next = sampleSum * b * b;
                    normSum = (u_mode == 8 || u_mode == 10) ? max(previous, next) : previous + next;
                    normScale = nextScale;
                }
                continue;
            }
            if (u_mode == 4 || u_mode == 5 || u_mode == 6 || u_mode == 13) {
                // RG holds channel minima, BA their maxima on subsequent passes.
                vec2 lo = u_mode == 4 ? rawValue.rr : rawValue.rg;
                vec2 hi = u_mode == 6 ? rawValue.ba : lo;
                if (u_mode == 13) {
                    // Missing readings invalidate only their own channel's range.
                    // Infinite bounds propagate through the ordinary min/max tiles.
                    bvec2 invalid = greaterThanEqual(floatBitsToUint(lo) & 0x7fffffffu, uvec2(0x7f800000u));
                    float infinity = uintBitsToFloat(0x7f800000u);
                    lo = mix(lo, vec2(-infinity), invalid);
                    hi = mix(hi, vec2(infinity), invalid);
                }
                minima = hasValue ? min(minima, lo) : lo;
                maxima = hasValue ? max(maxima, hi) : hi;
                hasValue = true;
                continue;
            }

            sum += valueAt(rawValue);
        }
    }

    if (u_mode == 11 || u_mode == 12) {
        outColor = vec4(sum, meanCorrection);
        return;
    }
    if (u_mode == 8 || u_mode == 10) {
        outColor = vec4(uintBitsToFloat(normScale), normSum,
                         u_displayRange ? vec2(componentValue(rangeLow), componentValue(rangeHigh)) : taps);
        return;
    }
    if (u_mode == 7 || u_mode == 9) {
        outColor = vec4(uintBitsToFloat(normScale), normSum, different ? 1.0 : 0.0, peakCount);
        return;
    }
    if (u_mode == 4 || u_mode == 5 || u_mode == 6 || u_mode == 13) {
        outColor = vec4(minima, maxima);
        return;
    }
    outColor = vec4(sum.x, sum.y, 0.0, 1.0);
}`;

const FS_SCALE_COMPLEX = `#version 300 es
precision highp float;
uniform sampler2D u_source;
uniform float u_scale;
in vec2 v_uv;
out vec4 outColor;

void main() {
    vec4 src = texture(u_source, v_uv);
    outColor = vec4(src.r * u_scale, src.g * u_scale, 0.0, 1.0);
}`;

const FS_SCALE_BY_PIXEL_REAL = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D u_source;
uniform ivec2 u_pixel;
uniform float u_epsilon;
in vec2 v_uv;
out vec4 outColor;

void main() {
    vec4 src = texture(u_source, v_uv);
    float denom = texelFetch(u_source, u_pixel, 0).r;
    float scale = abs(denom) > u_epsilon ? 1.0 / denom : 1.0;
    outColor = vec4(src.r * scale, src.g * scale, 0.0, 1.0);
}`;

const reduceProgByGL = new ContextResourceCache();
const scaleProgByGL = new ContextResourceCache();
const scaleByPixelProgByGL = new ContextResourceCache();
const scratchByGL = new ContextResourceCache(({ reduceA, reduceB }) => {
  reduceA.dispose(); reduceB.dispose();
});
const scaleScratchByGL = new ContextResourceCache(acc => acc.dispose());

export function disposeScalarReductionScratch(gl) {
  scratchByGL.delete(gl);
  scaleScratchByGL.delete(gl);
}

function createScratchAccumulator(sharedContext, contextCache, dimX, dimY) {
  const acc = new WebGLSignalAccumulator({ sharedContext, contextCache });
  let ready = false;
  try {
    if (!acc.init()) return null;
    acc.allowNonSquare = true;
    acc.resize(dimX, dimY);
    ready = acc.isSupported && !acc.contextLost;
    return ready ? acc : null;
  } finally {
    if (!ready) acc.dispose();
  }
}

function ensureReductionScratch(sourceAcc, region) {
  const gl = sourceAcc?.gl;
  if (!gl) return null;

  let scratch = scratchByGL.get(gl);
  if (!scratch) {
    const reduceA = createScratchAccumulator(sourceAcc, scratchByGL, 1, 1);
    if (!reduceA) return null;
    let reduceB;
    try {
      reduceB = createScratchAccumulator(sourceAcc, scratchByGL, 1, 1);
      if (!reduceB) return null;
    } finally {
      if (!reduceB) reduceA.dispose();
    }
    scratch = { reduceA, reduceB };
    scratchByGL.set(gl, scratch);
  }
  // Each ping-pong target retains its largest pass. Shrinking storage at every
  // level would recreate textures on every reduction, even at a fixed shape.
  const widthA = Math.max(1, Math.ceil(region.width / REDUCE_BLOCK_SIZE));
  const heightA = Math.max(1, Math.ceil(region.height / REDUCE_BLOCK_SIZE));
  const widthB = Math.max(1, Math.ceil(widthA / REDUCE_BLOCK_SIZE));
  const heightB = Math.max(1, Math.ceil(heightA / REDUCE_BLOCK_SIZE));
  let resized = false;
  try {
    if (scratch.reduceA.dimX !== widthA || scratch.reduceA.dimY !== heightA) {
      scratch.reduceA.resize(widthA, heightA);
    }
    if (!scratch.reduceA.isSupported || scratch.reduceA.contextLost) return null;
    if (scratch.reduceB.dimX !== widthB || scratch.reduceB.dimY !== heightB) {
      scratch.reduceB.resize(widthB, heightB);
    }
    if (!scratch.reduceB.isSupported || scratch.reduceB.contextLost) return null;
    resized = true;
  } finally {
    if (!resized) scratchByGL.delete(gl);
  }
  return scratch;
}

function getReduceProg(acc) {
  let prog = reduceProgByGL.get(acc.gl);
  if (!prog) {
    prog = acc.createProgram(VS_QUAD_PASSTHROUGH, FS_REDUCE_BLOCK);
    reduceProgByGL.set(acc.gl, prog);
  }
  return prog;
}

function getScaleProg(acc) {
  let prog = scaleProgByGL.get(acc.gl);
  if (!prog) {
    prog = acc.createProgram(VS_QUAD_PASSTHROUGH, FS_SCALE_COMPLEX);
    scaleProgByGL.set(acc.gl, prog);
  }
  return prog;
}

function getScaleByPixelProg(acc) {
  let prog = scaleByPixelProgByGL.get(acc.gl);
  if (!prog) {
    prog = acc.createProgram(VS_QUAD_PASSTHROUGH, FS_SCALE_BY_PIXEL_REAL);
    scaleByPixelProgByGL.set(acc.gl, prog);
  }
  return prog;
}

function ensureScaleScratch(acc) {
  const gl = acc?.gl;
  if (!gl) return null;

  let scratch = scaleScratchByGL.get(gl);
  const dimX = acc.dimX || acc.width;
  const dimY = acc.dimY || acc.height;
  if (!scratch) {
    scratch = createScratchAccumulator(acc, scaleScratchByGL, dimX, dimY);
    if (!scratch) return null;
    scaleScratchByGL.set(gl, scratch);
  } else if (scratch.dimX !== dimX || scratch.dimY !== dimY) {
    let ready = false;
    try {
      scratch.allowNonSquare = acc.allowNonSquare;
      scratch.resize(dimX, dimY);
      ready = scratch.isSupported && !scratch.contextLost;
      if (!ready) return null;
    } finally {
      if (!ready) scaleScratchByGL.delete(gl);
    }
  }
  return scratch;
}

function requiresInitialTransform(mode) {
  return (
    mode === GPU_REDUCE_ENERGY ||
    mode === GPU_REDUCE_SCALED_ENERGY ||
    mode === GPU_REDUCE_SCALED_PEAK ||
    mode === GPU_REDUCE_MEAN_REAL_IMAG ||
    isMinMaxReduction(mode)
  );
}

function isMinMaxReduction(mode) {
  return mode === GPU_REDUCE_MIN_MAX_REAL || mode === GPU_REDUCE_MIN_MAX_REAL_IMAG || mode === GPU_REDUCE_CHANNEL_RANGES;
}

function reduceGpuBlocks(sourceAcc, mode, { separateChannels, mean, compare, keepTexture, display } = {}) {
  if (!sourceAcc?.gl || sourceAcc.contextLost || !sourceAcc.accumTexture || sourceAcc.dataVersion === 0) {
    return null;
  }

  const region = getSignalTextureRegion(sourceAcc);
  const other = compare && getSignalTextureRegion(compare);
  if (other && (other.width !== region.width || other.height !== region.height ||
      !compare.accumTexture || compare.gl !== sourceAcc.gl)) {
    throw new RangeError('Energy comparison requires two fields on the same GPU grid.');
  }
  const scratch = ensureReductionScratch(sourceAcc, region);
  if (!scratch) return null;
  const prog = getReduceProg(sourceAcc);
  if (!prog) return null;

  const gl = sourceAcc.gl;
  let srcTex = sourceAcc.accumTexture;
  let srcW = region.width;
  let srcH = region.height;
  let srcAcc = sourceAcc;
  let dstAcc = scratch.reduceA;
  let nextAcc = scratch.reduceB;
  let firstPass = true;

  while (srcW > 1 || srcH > 1 || (firstPass && requiresInitialTransform(mode))) {
    const dstW = Math.max(1, Math.ceil(srcW / REDUCE_BLOCK_SIZE));
    const dstH = Math.max(1, Math.ceil(srcH / REDUCE_BLOCK_SIZE));
    gl.bindFramebuffer(gl.FRAMEBUFFER, dstAcc.fbo);
    gl.viewport(0, 0, dstW, dstH);
    gl.disable(gl.BLEND);
    gl.colorMask(true, true, true, true);
    gl.useProgram(prog.handle);

    if (firstPass) {
      gl.uniform1i(prog.locs.u_displayRange, display ? 1 : 0);
      gl.uniform2i(prog.locs.u_otherOrigin, other?.x ?? -1, other?.y ?? -1);
      gl.uniform1i(prog.locs.u_other, other ? 1 : 0);
      if (other) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, compare.accumTexture);
      }
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.uniform1i(prog.locs.u_source, 0);
    gl.uniform1i(prog.locs.u_srcW, srcW);
    gl.uniform1i(prog.locs.u_srcH, srcH);
    gl.uniform1i(prog.locs.u_srcX, firstPass ? region.x : 0);
    gl.uniform1i(prog.locs.u_srcY, firstPass ? region.y : 0);
    let passMode = mode;
    if (!firstPass && mode === GPU_REDUCE_ENERGY) {
      passMode = GPU_REDUCE_SUM_REAL;
    } else if (!firstPass && mode === GPU_REDUCE_SCALED_ENERGY) {
      passMode = GPU_REDUCE_SCALED_ENERGY_PAIR;
    } else if (!firstPass && mode === GPU_REDUCE_SCALED_PEAK) {
      passMode = GPU_REDUCE_SCALED_PEAK_PAIR;
    } else if (!firstPass && mode === GPU_REDUCE_MEAN_REAL_IMAG) {
      passMode = GPU_REDUCE_COMPENSATED_SUM_PAIR;
    } else if (!firstPass && isMinMaxReduction(mode)) {
      passMode = GPU_REDUCE_MIN_MAX_PAIR;
    }
    gl.uniform1i(prog.locs.u_mode, passMode);
    if (passMode === GPU_REDUCE_MEAN_REAL_IMAG) {
      gl.uniform2f(prog.locs.u_meanOrigin, mean.origin.real, mean.origin.imag);
      gl.uniform2f(prog.locs.u_meanScale, mean.scale.real, mean.scale.imag);
    }
    dstAcc.drawQuad(prog);
    dstAcc.dataVersion++;
    firstPass = false;

    srcTex = dstAcc.accumTexture;
    srcW = dstW;
    srcH = dstH;
    srcAcc = dstAcc;
    const tmp = dstAcc;
    dstAcc = nextAcc;
    nextAcc = tmp;
  }

  if (keepTexture) return srcTex;
  gl.bindFramebuffer(gl.FRAMEBUFFER, srcAcc.fbo);
  if (!reduceGpuBlocks._pixel) {
    reduceGpuBlocks._pixel = new Float32Array(4);
  }
  gl.readPixels(firstPass ? region.x : 0, firstPass ? region.y : 0, 1, 1, gl.RGBA, gl.FLOAT, reduceGpuBlocks._pixel);
  let r = reduceGpuBlocks._pixel[0];
  let g = reduceGpuBlocks._pixel[1];
  if (display) {
    if (!Number.isFinite(r) || !Number.isFinite(g)) return null;
    const [, , minVal, maxVal] = reduceGpuBlocks._pixel;
    return { minVal, maxVal, maxMagnitude: r * Math.sqrt(g) };
  }
  if (isMinMaxReduction(mode)) {
    const [rMin, iMin, rMax, iMax] = reduceGpuBlocks._pixel;
    if (mode === GPU_REDUCE_CHANNEL_RANGES) {
      return { real: { min: rMin, max: rMax }, imag: { min: iMin, max: iMax } };
    }
    const min = Math.min(rMin, iMin), max = Math.max(rMax, iMax);
    if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
    const result = { real: min, imag: max };
    if (separateChannels) {
      result.channelRanges = {
        real: { min: rMin, max: rMax },
        imag: mode === GPU_REDUCE_MIN_MAX_REAL_IMAG ? { min: iMin, max: iMax } : { min: 0, max: 0 },
      };
    }
    return result;
  }
  if (mode === GPU_REDUCE_MEAN_REAL_IMAG) {
    const count = region.width * region.height;
    return {
      real: mean.scale.real ? (r + reduceGpuBlocks._pixel[2]) / count / mean.scale.real : NaN,
      imag: mean.scale.imag ? (g + reduceGpuBlocks._pixel[3]) / count / mean.scale.imag : NaN,
    };
  }
  if (!Number.isFinite(r) || !Number.isFinite(g)) {
    if (mode === GPU_REDUCE_SCALED_ENERGY || mode === GPU_REDUCE_SCALED_PEAK) {
      throw new RangeError('Normalization requires finite input samples.');
    }
    return null;
  }
  const result = { real: r, imag: g };
  if (other) result.equal = reduceGpuBlocks._pixel[2] === 0;
  if (mode === GPU_REDUCE_SCALED_ENERGY) result.uniquePeak = reduceGpuBlocks._pixel[3] === 1;
  if (mode === GPU_REDUCE_SCALED_PEAK) {
    const [, , first, second] = reduceGpuBlocks._pixel;
    if (first > 0) result.taps = { first: first - 1, second: second - 1 };
  }
  return result;
}

// Magnitude, real and imaginary presentations share a single GPU pass
// chain and one pixel read. The peak is rescaled only in double precision.
export function reduceDisplayRangeGpu(sourceAcc) {
  return reduceGpuBlocks(sourceAcc, GPU_REDUCE_SCALED_PEAK, { display: true });
}

export function reduceScalarGpu(sourceAcc, mode) {
  const reduced = reduceGpu2D(sourceAcc, mode);
  return reduced ? reduced.real : null;
}

// Nearby, same-sign Float32 readings subtract exactly (Sterbenz's lemma).
// Keep this common level separate throughout mean subtraction. Channels with a
// wide or mixed-sign range retain the origin-free, overflow-safe reduction.
function meanOrigin({ min, max }) {
  if (min > 0 && max <= 2 * min) return min;
  if (max < 0 && min >= 2 * max) return min;
  return 0;
}

// Powers of two preserve the source bits. Use original units for ordinary
// readings, leaving room for the full sum at the top of the Float32 range.
function meanScale(range, origin, count) {
  const extent = Math.max(Math.abs(range.min - origin), Math.abs(range.max - origin));
  if (!Number.isFinite(extent)) return 0;
  if (!extent) return 1;
  const exponent = Math.ceil(Math.log2(extent));
  if (exponent < -60) return 2 ** Math.min(126, -exponent);
  return 2 ** Math.min(0, 125 - exponent - Math.ceil(Math.log2(count)));
}

// An infinite bound flags a nonfinite sample in that channel. Previews
// can then fall back to their finite-sample scan without losing good data.
export function reduceChannelRangesGpu(sourceAcc) {
  return reduceGpuBlocks(sourceAcc, GPU_REDUCE_CHANNEL_RANGES);
}

export function reduceMeanOffsetsGpu(sourceAcc) {
  const range = reduceChannelRangesGpu(sourceAcc);
  if (!range) return null;
  const { real, imag } = range;
  const origin = { real: meanOrigin(real), imag: meanOrigin(imag) };
  if (real.min === real.max && imag.min === imag.max) return { origin, offsets: { real: 0, imag: 0 } };
  const { width, height } = getSignalTextureRegion(sourceAcc);
  const count = width * height;
  const scale = { real: meanScale(real, origin.real, count), imag: meanScale(imag, origin.imag, count) };
  const offsets = reduceGpuBlocks(sourceAcc, GPU_REDUCE_MEAN_REAL_IMAG, { mean: { origin, scale } });
  return offsets && { origin, offsets };
}

export function reduceGpu2D(sourceAcc, mode, separateChannels = false) {
  if (mode === GPU_REDUCE_MAX_MAGNITUDE) {
    const bounds = reduceDisplayRangeGpu(sourceAcc);
    return bounds ? { real: bounds.maxMagnitude, imag: 0 } : null;
  }
  if (mode !== GPU_REDUCE_MEAN_REAL_IMAG) return reduceGpuBlocks(sourceAcc, mode, { separateChannels });
  const mean = reduceMeanOffsetsGpu(sourceAcc);
  // Paired measurements require both channels. Subtract Mean uses the
  // channel offsets separately and can still publish the defined channel.
  if (!mean || !Number.isFinite(mean.offsets.real) || !Number.isFinite(mean.offsets.imag)) return null;
  return {
    real: mean.origin.real + mean.offsets.real,
    imag: mean.origin.imag + mean.offsets.imag,
  };
}

export function reducePairGpu(sourceAcc, mode, compare = null) {
  if (compare && mode === GPU_REDUCE_SCALED_ENERGY) return reduceGpuBlocks(sourceAcc, mode, { compare });
  return reduceGpu2D(sourceAcc, mode);
}

// Pixel (0,0) holds the real/imaginary minima and maxima. Borrow it only
// until the next reduction in this WebGL context. No CPU readback.
export function borrowRangeTextureGpu(sourceAcc) {
  return reduceGpuBlocks(sourceAcc, GPU_REDUCE_MIN_MAX_REAL_IMAG, { keepTexture: true });
}

export function reduceRangeGpu(sourceAcc, { includeImag = false, separateChannels = false } = {}) {
  const mode = includeImag ? GPU_REDUCE_MIN_MAX_REAL_IMAG : GPU_REDUCE_MIN_MAX_REAL;
  const reduced = reduceGpu2D(sourceAcc, mode, separateChannels);
  if (!reduced) return null;
  const minVal = reduced.real;
  const maxVal = reduced.imag;
  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) return null;
  return {
    minVal: Math.min(minVal, maxVal),
    maxVal: Math.max(minVal, maxVal),
    ...(separateChannels && { channelRanges: reduced.channelRanges }),
  };
}

function prepareScaleTarget(sourceAcc, targetAcc) {
  // Scaling preserves storage geometry; normalized texture coordinates must not
  // stretch a padded source into packed scratch (or relocate its logical origin).
  targetAcc.allowNonSquare = sourceAcc.allowNonSquare;
  targetAcc.resize(sourceAcc.dimX || sourceAcc.width, sourceAcc.dimY || sourceAcc.height);
  targetAcc.setZeroCentered(sourceAcc.zeroCentered);
}

export function scaleAccumulatorGpu(sourceAcc, targetAcc, scale) {
  if (!sourceAcc?.gl || !targetAcc?.gl || sourceAcc.gl !== targetAcc.gl) return false;
  if (sourceAcc.contextLost || targetAcc.contextLost || !sourceAcc.accumTexture) return false;
  if (!Number.isFinite(scale)) return false;

  prepareScaleTarget(sourceAcc, targetAcc);

  const gl = targetAcc.gl;
  const prog = getScaleProg(targetAcc);
  if (!prog) return false;

  gl.bindFramebuffer(gl.FRAMEBUFFER, targetAcc.fbo);
  gl.viewport(0, 0, targetAcc.width, targetAcc.height);
  gl.disable(gl.BLEND);
  gl.colorMask(true, true, true, true);
  gl.useProgram(prog.handle);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, sourceAcc.accumTexture);
  gl.uniform1i(prog.locs.u_source, 0);
  gl.uniform1f(prog.locs.u_scale, scale);
  targetAcc.drawQuad(prog);
  targetAcc.dataVersion++;
  targetAcc._op2dSliceCoordinateMode = sourceAcc._op2dSliceCoordinateMode || 'display';
  return true;
}

export function scaleAccumulatorInPlaceGpu(acc, scale) {
  if (!acc?.gl || acc.contextLost || !acc.accumTexture) return false;
  if (Math.abs(scale - 1) < 1e-12) return true;

  const scratch = ensureScaleScratch(acc);
  if (!scratch) return false;
  if (!scaleAccumulatorGpu(acc, scratch, scale)) return false;

  acc.computeRealImagFrom(scratch, { polar: false, zeroCentered: acc.zeroCentered });
  return true;
}

export function scaleAccumulatorByPixelGpu(sourceAcc, targetAcc, pixelX, pixelY, epsilon = 1e-10) {
  if (!sourceAcc?.gl || !targetAcc?.gl || sourceAcc.gl !== targetAcc.gl) return false;
  if (sourceAcc.contextLost || targetAcc.contextLost || !sourceAcc.accumTexture) return false;
  if (!Number.isFinite(pixelX) || !Number.isFinite(pixelY)) return false;

  const dimX = sourceAcc.dimX || sourceAcc.width;
  const dimY = sourceAcc.dimY || sourceAcc.height;
  const px = Math.max(0, Math.min(dimX - 1, Math.round(pixelX)));
  const displayRow = Math.max(0, Math.min(dimY - 1, Math.round(pixelY)));
  const coordinateMode = sourceAcc._op2dSliceCoordinateMode || 'display';
  const py = coordinateMode === 'readback' ? displayRow : dimY - 1 - displayRow;

  const region = getSignalTextureRegion(sourceAcc);
  prepareScaleTarget(sourceAcc, targetAcc);

  const gl = targetAcc.gl;
  const prog = getScaleByPixelProg(targetAcc);
  if (!prog) return false;

  gl.bindFramebuffer(gl.FRAMEBUFFER, targetAcc.fbo);
  gl.viewport(0, 0, targetAcc.width, targetAcc.height);
  gl.disable(gl.BLEND);
  gl.colorMask(true, true, true, true);
  gl.useProgram(prog.handle);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, sourceAcc.accumTexture);
  gl.uniform1i(prog.locs.u_source, 0);
  gl.uniform2i(prog.locs.u_pixel, region.x + px, region.y + py);
  gl.uniform1f(prog.locs.u_epsilon, epsilon);
  targetAcc.drawQuad(prog);
  targetAcc.dataVersion++;
  targetAcc._op2dSliceCoordinateMode = sourceAcc._op2dSliceCoordinateMode || 'display';
  return true;
}

export function scaleAccumulatorByPixelInPlaceGpu(acc, pixelX, pixelY, epsilon = 1e-10) {
  if (!acc?.gl || acc.contextLost || !acc.accumTexture) return false;

  const scratch = ensureScaleScratch(acc);
  if (!scratch) return false;
  if (!scaleAccumulatorByPixelGpu(acc, scratch, pixelX, pixelY, epsilon)) return false;

  acc.computeRealImagFrom(scratch, { polar: false, zeroCentered: acc.zeroCentered });
  return true;
}

export function readAccumulatorPixelGpu(acc, x, y) {
  if (!acc?.gl || acc.contextLost || !acc.fbo) return null;

  const gl = acc.gl;
  const dimX = acc.dimX || acc.width;
  const dimY = acc.dimY || acc.height;
  const px = Math.max(0, Math.min(dimX - 1, Math.round(x)));
  const displayRow = Math.max(0, Math.min(dimY - 1, Math.round(y)));
  const coordinateMode = acc._op2dSliceCoordinateMode || 'display';
  const py = coordinateMode === 'readback' ? displayRow : dimY - 1 - displayRow;
  gl.bindFramebuffer(gl.FRAMEBUFFER, acc.fbo);
  if (!readAccumulatorPixelGpu._pixel) {
    readAccumulatorPixelGpu._pixel = new Float32Array(4);
  }
  const region = getSignalTextureRegion(acc);
  gl.readPixels(region.x + px, region.y + py, 1, 1, gl.RGBA, gl.FLOAT, readAccumulatorPixelGpu._pixel);
  const r = readAccumulatorPixelGpu._pixel[0];
  const g = readAccumulatorPixelGpu._pixel[1];
  if (!Number.isFinite(r) || !Number.isFinite(g)) return null;
  return { real: r, imag: g };
}

// A render and the imperative redraw can request the same slice. Keep just
// the last GPU region per accumulator, in framebuffer order. Plots receive
// independent channels, so rescaling a curve cannot change the next read.
const lastCrossSection = new WeakMap();

export function readAccumulatorCrossSectionGpu(acc, slicePos, orientation = 'horizontal', coordinateMode = acc?._op2dSliceCoordinateMode || 'display') {
  if (!acc?.gl || !acc.fbo || acc.contextLost || acc.gl.isContextLost?.() ||
      acc.isSupported === false || acc.dataVersion === 0) {
    lastCrossSection.delete(acc);
    return null;
  }

  const { gl, fbo, accumTexture: texture, dataVersion: version, _contextGeneration: generation } = acc;
  const dimX = acc.dimX || acc.width;
  const dimY = acc.dimY || acc.height;
  if (!Number.isInteger(dimX) || !Number.isInteger(dimY) || dimX <= 0 || dimY <= 0 || !Number.isFinite(slicePos)) return null;

  const horizontal = orientation === 'horizontal';
  const display = coordinateMode !== 'readback';
  const position = Math.max(0, Math.min((horizontal ? dimY : dimX) - 1, Math.round(slicePos)));
  const row = display ? dimY - 1 - position : position;
  const width = horizontal ? dimX : 1;
  const height = horizontal ? 1 : dimY;
  const x = (acc.zeroCentered ? Math.floor((acc.width - dimX) / 2) : 0) + (horizontal ? 0 : position);
  const y = (acc.zeroCentered ? Math.floor((acc.height - dimY) / 2) : 0) + (horizontal ? row : 0);

  const last = lastCrossSection.get(acc);
  let data = last?.data;
  if (!last || last.version !== version || last.texture !== texture || last.fbo !== fbo ||
      last.gl !== gl || last.generation !== generation ||
      last.x !== x || last.y !== y || last.width !== width || last.height !== height) {
    lastCrossSection.delete(acc);
    // The accumulator checks WebGL errors and restores the read framebuffer.
    // Only reuse these private buffers, never a previous plot's channels.
    const scratch = data?.real.length === width * height ? data : null;
    data = acc.readback('all', { x, y, width, height }, scratch);
    if (!data) return null;
    if (texture && Number.isSafeInteger(version) && version > 0) {
      lastCrossSection.set(acc, { gl, fbo, texture, version, generation, x, y, width, height, data });
    }
  }

  const real = data.real.slice();
  const imag = data.imag.slice();
  if (!horizontal && display) {
    real.reverse();
    imag.reverse();
  }
  return { real, imag };
}
