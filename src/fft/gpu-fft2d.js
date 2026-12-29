/**
 * GPU-based 2D FFT using WebGL2 Cooley-Tukey butterfly algorithm.
 *
 * Performs the entire FFT on the GPU using ping-pong rendering between
 * two accumulator FBOs. No CPU readback required.
 *
 * Algorithm:
 *   2D FFT = row-wise 1D FFTs (horizontal passes) + column-wise 1D FFTs (vertical passes)
 *   Each 1D FFT of length N requires log2(N) butterfly stages.
 *   Each stage is one fullscreen fragment shader draw call.
 *
 * Data format: RGBA32F textures where R = real, G = imaginary (matches WebGLSignalAccumulator).
 *
 * Constraints:
 *   - Power-of-2 dimensions only (128, 256, 512, etc.)
 *   - Requires WebGL2 with EXT_color_buffer_float
 */

import { REDUCED_PHASOR_GLSL } from '../gpuRuntime/reducedPhasorGLSL.js';
import { VS_QUAD_PASSTHROUGH } from '../shaders/common.js';
import { ContextResourceCache } from '../gpuRuntime/ContextResourceCache.js';
import { fftOutputOrigin2D } from '../signals/coordinateOrder2D.js';
import { getSignalTextureRegion } from '../gpuRuntime/readSignalRegion.js';

// All passes operate on logical samples, not the square presentation padding.
const FFT_REGION = `
uniform vec2 u_sourceOrigin;
uniform vec2 u_targetOrigin;
uniform vec2 u_dimensions;
uniform float u_texWidth;
uniform float u_texHeight;
vec2 logicalPixel() { return floor(gl_FragCoord.xy) - u_targetOrigin; }
bool outsideSignal(vec2 p) {
    return any(lessThan(p, vec2(0.0))) || any(greaterThanEqual(p, u_dimensions));
}
vec2 sourceUV(vec2 p) {
    return (u_sourceOrigin + p + 0.5) / vec2(u_texWidth, u_texHeight);
}
`;

// An ordinary transform uses B/A for the extended range. For circular
// products the two lanes instead carry independent transforms of the
// real and imaginary input planes, including both spectra's phases.
const FFT_RANGE = `
const float largeComponent = 1.2089258196146292e24; // 2^80
const float highUnit = 1099511627776.0; // 2^40
// Final scale (zero until publication), two channel flags and lane mode.
// Mode 0 is ordinary, +1 separates, -1 joins, -0.5 joins a 1/N inverse.
uniform vec4 u_output;

vec4 finishFftPass(vec4 value) {
    float scale = u_output.x;
    if (scale == 0.0) return value;
    if (u_output.w > 0.0) return value * scale;
    if (u_output.w < 0.0) return vec4(value.rb * scale, 0.0, 1.0);
    vec2 result = value.rg * scale;
    if (any(notEqual(value.ba, vec2(0.0)))) {
        vec2 combined = (value.rg / highUnit + value.ba) * (scale * highUnit);
        result = mix(result, combined, notEqual(value.ba, vec2(0.0)));
    }
    return vec4(mix(vec2(0.0), result, notEqual(u_output.yz, vec2(0.0))), 0.0, 1.0);
}
`;

// ─── Butterfly fragment shader ─────────────────────────────────────────────
// Performs one stage of the Cooley-Tukey radix-2 DIT butterfly.
//
// For each output pixel, computes:
//   X[k] = E[k] + W * O[k]    (top half)
//   X[k + N/2] = E[k] - W * O[k]  (bottom half)
//
// where W = exp(-i * 2π * k / N) is the twiddle factor (forward FFT)
// or    W = exp(+i * 2π * k / N) for inverse FFT.
//
// The shader handles both horizontal (row-wise) and vertical (column-wise) passes
// via the u_horizontal uniform.
const FS_BUTTERFLY = `#version 300 es
precision highp float;
precision highp int;

uniform highp sampler2D u_source;
uniform int u_halfSize;      // Half the number of samples in this butterfly group
uniform int u_horizontal;    // 1 = row-wise pass, 0 = column-wise pass
${FFT_REGION}
${FFT_RANGE}
uniform float u_inverse;     // 1.0 for forward FFT, -1.0 for inverse FFT

in vec2 v_uv;
out vec4 outColor;

${REDUCED_PHASOR_GLSL}
// k / butterflySize is a dyadic fraction in [0, 1/2). Reduce to
// [-pi/4, pi/4] using its exact nearest quarter-turn before rounding to radians.
// Some WebGL backends' native sin/cos lose ~1e-4 in a single butterfly.
vec2 butterflyRoot(float turns) {
    float quarters = 4.0 * turns;
    float nearest = floor(quarters + 0.5);
    float x = (quarters - nearest) * 1.5707963267948966;
    vec2 root = reducedPhasor(x);
    if (nearest == 0.0) return root;
    if (nearest == 1.0) return vec2(-root.y, root.x);
    return -root;
}

void main() {
    // Integer pixel coordinates (v_uv maps fragment centers to half-integers)
    vec2 pixel = logicalPixel();
    if (outsideSignal(pixel)) { outColor = vec4(0.0); return; }
    float px = pixel.x;
    float py = pixel.y;

    // The stage bit selects the butterfly half. Flipping it finds the
    // partner; the lower bits give the root index within either half.
    int idx = int(u_horizontal == 1 ? px : py);
    bool isTopHalf = (idx & u_halfSize) == 0;
    float partnerIdx = float(idx ^ u_halfSize);
    float turns = float(idx & (u_halfSize - 1)) / float(2 * u_halfSize);
    vec2 root = butterflyRoot(turns);
    float wr = root.x;
    float wi = -u_inverse * root.y;

    // Sample the two inputs
    vec2 evenUV, oddUV;
    if (u_horizontal == 1) {
        float evenX = isTopHalf ? float(idx) : partnerIdx;
        float oddX  = isTopHalf ? partnerIdx : float(idx);
        evenUV = sourceUV(vec2(evenX, py));
        oddUV  = sourceUV(vec2(oddX, py));
    } else {
        float evenY = isTopHalf ? float(idx) : partnerIdx;
        float oddY  = isTopHalf ? partnerIdx : float(idx);
        evenUV = sourceUV(vec2(px, evenY));
        oddUV  = sourceUV(vec2(px, oddY));
    }

    vec4 evenVal = texture(u_source, evenUV);
    vec4 oddVal  = texture(u_source, oddUV);

    // A two-plane 1/N inverse uses both lanes for data. Divide by two
    // at each stage to bound growth. Delay the division for ordinary
    // values so a representable small average survives a flushed half.
    vec4 after = vec4(1.0);
    if (u_output.w == -0.5) {
        vec4 level = max(abs(evenVal), abs(oddVal));
        bvec2 large = greaterThan(max(level.rb, level.ga), vec2(4.2535296e37)); // 2^125
        vec4 before = mix(vec2(1.0), vec2(0.5), large).xxyy;
        evenVal *= before;
        oddVal *= before;
        after = mix(vec2(0.5), vec2(1.0), large).xxyy;
    }
    vec4 product = wr * oddVal + wi * vec4(-oddVal.g, oddVal.r, -oddVal.a, oddVal.b);
    outColor = finishFftPass((isTopHalf ? evenVal + product : evenVal - product) * after);
}
`;

// ─── Bit-reversal permutation shader ────────────────────────────────────────
// Reorders data by bit-reversing the index along one dimension.
// Required before Cooley-Tukey DIT butterfly stages.
const FS_BIT_REVERSE = `#version 300 es
precision highp float;

uniform highp sampler2D u_source;
uniform float u_N;           // FFT length for this dimension
uniform int u_horizontal;    // 1 = row-wise, 0 = column-wise
${FFT_REGION}
${FFT_RANGE}
uniform float u_logN;        // log2(N)

in vec2 v_uv;
out vec4 outColor;

// Bit-reverse an integer index (up to 16 bits)
int bitReverse(int x, int bits) {
    int result = 0;
    for (int i = 0; i < 16; i++) {
        if (i >= bits) break;
        result = (result << 1) | (x & 1);
        x >>= 1;
    }
    return result;
}

void main() {
    vec2 pixel = logicalPixel();
    if (outsideSignal(pixel)) { outColor = vec4(0.0); return; }
    float px = pixel.x;
    float py = pixel.y;

    float idx = u_horizontal == 1 ? px : py;
    int iIdx = int(idx);
    int bits = int(u_logN);
    int revIdx = bitReverse(iIdx, bits);

    vec2 srcUV;
    if (u_horizontal == 1) {
        srcUV = sourceUV(vec2(float(revIdx), py));
    } else {
        srcUV = sourceUV(vec2(px, float(revIdx)));
    }

    vec4 value = texture(u_source, srcUV);
    if (u_horizontal == 1) {
        if (u_output.w != 0.0) {
            outColor = u_output.w > 0.0 ? vec4(value.r, 0.0, value.g, 0.0) : value;
            return;
        }
        // <=2^80 remains below float overflow through both axes (at most
        // 16 stages per axis). Scale larger components by 2^-40 exactly.
        bvec2 large = greaterThan(abs(value.rg), vec2(largeComponent));
        outColor = vec4(mix(value.rg, vec2(0.0), large),
                        mix(vec2(0.0), value.rg, large) / highUnit);
    } else {
        outColor = finishFftPass(value);
    }
}
`;

// Final copy restores the auxiliary field and applies the requested divisor.
const FS_FINISH = `#version 300 es
precision highp float;

uniform highp sampler2D u_source;
${FFT_REGION}
${FFT_RANGE}
in vec2 v_uv;
out vec4 outColor;

void main() {
    vec2 pixel = logicalPixel();
    if (outsideSignal(pixel)) { outColor = vec4(0.0); return; }
    vec4 val = texture(u_source, sourceUV(pixel));
    outColor = finishFftPass(val);
}
`;

// ─── fftShift shader (inline copy — avoids depending on FFTShift2DOp) ──────
// Swaps quadrants: Q0↔Q3, Q1↔Q2. Used when input is zero-centered.
const FS_FFTSHIFT = `#version 300 es
precision highp float;

uniform highp sampler2D u_source;
${FFT_REGION}
${FFT_RANGE}
uniform float u_shiftX;
uniform float u_shiftY;
in vec2 v_uv;
out vec4 outColor;

void main() {
    vec2 pixel = logicalPixel();
    if (outsideSignal(pixel)) { outColor = vec4(0.0); return; }
    float srcX = mod(pixel.x + u_shiftX, u_dimensions.x);
    float srcY = mod(pixel.y + u_shiftY, u_dimensions.y);
    vec2 srcUV = sourceUV(vec2(srcX, srcY));
    outColor = finishFftPass(texture(u_source, srcUV));
}
`;

// ─── Shader program cache (keyed by GL context) ────────────────────────────
const programCache = new ContextResourceCache();

function getPrograms(acc) {
  let progs = programCache.get(acc.gl);
  if (progs) return progs;

  progs = {
    butterfly: acc.createProgram(VS_QUAD_PASSTHROUGH, FS_BUTTERFLY),
    bitReverse: acc.createProgram(VS_QUAD_PASSTHROUGH, FS_BIT_REVERSE),
    finish: acc.createProgram(VS_QUAD_PASSTHROUGH, FS_FINISH),
    fftShift: acc.createProgram(VS_QUAD_PASSTHROUGH, FS_FFTSHIFT),
  };
  programCache.set(acc.gl, progs);
  return progs;
}

/**
 * Check if a number is a power of 2.
 */
function isPowerOf2(n) {
  return n > 0 && (n & (n - 1)) === 0;
}

/**
 * Return the scalar applied by gpuFFT2D for a normalization mode.
 * This is metadata only; it lets callers update display ranges without
 * reading back the whole FFT output when only normalization changed.
 */
export function getGpuFFTNormalizationScale(dimX, dimY, normalize = 'none') {
  const N = dimX * dimY;
  if (!Number.isFinite(N) || N <= 0) return 1.0;
  if (normalize === 'n') return 1.0 / N;
  if (normalize === 'root-n') return 1.0 / Math.sqrt(N);
  return 1.0;
}

/**
 * Return the zero-centered origin in raw framebuffer/readback coordinates.
 *
 * Nuthatch's display convention maps (0, 0) to screen row/column
 * floor(dim / 2). WebGL framebuffer/readback rows are bottom-up, so the same
 * visual center row is dimY - 1 - floor(dimY / 2) in GPU row coordinates.
 */
export function getGpuZeroCenteredOrigin(dimX, dimY) {
  return fftOutputOrigin2D(dimX, dimY, true, 'math');
}

export function getGpuFftPreShift(dimX, dimY) {
  return getGpuZeroCenteredOrigin(dimX, dimY);
}

export function getGpuFftPostShift(dimX, dimY, pre = getGpuFftPreShift(dimX, dimY)) {
  return {
    x: ((dimX - pre.x) % dimX + dimX) % dimX,
    y: ((dimY - pre.y) % dimY + dimY) % dimY,
  };
}

/**
 * Run a shader pass: bind source texture, set up FBO on dest, draw.
 */
function renderPass(gl, destAcc, sourceAcc, prog, setUniforms) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, destAcc.fbo);
  gl.viewport(0, 0, destAcc.width, destAcc.height);
  gl.disable(gl.BLEND);
  gl.colorMask(true, true, true, true);

  gl.useProgram(prog.handle);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, sourceAcc.accumTexture);
  gl.uniform1i(prog.locs.u_source, 0);

  setUniforms(prog.locs);
  const source = getSignalTextureRegion(sourceAcc);
  const target = getSignalTextureRegion(destAcc);
  gl.uniform2f(prog.locs.u_sourceOrigin, source.x, source.y);
  gl.uniform2f(prog.locs.u_targetOrigin, target.x, target.y);
  gl.uniform2f(prog.locs.u_dimensions, target.width, target.height);
  gl.uniform1f(prog.locs.u_texWidth, sourceAcc.width);
  gl.uniform1f(prog.locs.u_texHeight, sourceAcc.height);

  destAcc.drawQuad(prog);
}

// Intermediate passes always retain both complex lanes, including the extended range.
function setFftOutput(gl, locs, scale, channels, laneMode = 0) {
  gl.uniform4f(locs.u_output, scale, channels?.isImagOnly === true ? 0 : 1, channels?.isRealOnly === true ? 0 : 1, laneMode);
}

/**
 * Execute a 1D FFT along one dimension using butterfly passes.
 *
 * @param {WebGLRenderingContext} gl
 * @param {WebGLSignalAccumulator} accA - ping accumulator
 * @param {WebGLSignalAccumulator} accB - pong accumulator
 * @param {number} N - FFT length (power of 2)
 * @param {boolean} horizontal - true for row-wise, false for column-wise
 * @param {number} inverse - 1.0 for forward, -1.0 for inverse
 * @param {Object} progs - compiled shader programs
 * @param {number} startParity - 0 if data starts in accA, 1 if in accB
 * @param {number} outputScale - nonzero only if the final draw can publish directly
 * @param {Object} [outputChannels] - guaranteed channels of the final result
 * @param {number} [laneMode] - packing for circular products, or zero for an ordinary FFT
 * @returns {number} - parity after all passes (0=accA, 1=accB)
 */
function fft1DPasses(gl, accA, accB, N, horizontal, inverse, progs, startParity, outputScale, outputChannels, laneMode) {
  const logN = Math.log2(N);
  const texW = accA.width;
  const texH = accA.height;
  const accs = [accA, accB];
  let parity = startParity;

  // Step 1: Bit-reversal permutation
  const src = accs[parity];
  const dst = accs[1 - parity];
  renderPass(gl, dst, src, progs.bitReverse, (locs) => {
    gl.uniform1f(locs.u_N, N);
    gl.uniform1i(locs.u_horizontal, horizontal ? 1 : 0);
    gl.uniform1f(locs.u_texWidth, texW);
    gl.uniform1f(locs.u_texHeight, texH);
    gl.uniform1f(locs.u_logN, logN);
    setFftOutput(gl, locs, N === 1 && parity === 0 ? outputScale : 0, outputChannels, laneMode);
  });
  parity = 1 - parity;

  // Step 2: log2(N) butterfly stages
  for (let stage = 0; stage < logN; stage++) {
    const src2 = accs[parity];
    const dst2 = accs[1 - parity];
    renderPass(gl, dst2, src2, progs.butterfly, (locs) => {
      gl.uniform1i(locs.u_halfSize, 2 ** stage);
      gl.uniform1i(locs.u_horizontal, horizontal ? 1 : 0);
      gl.uniform1f(locs.u_texWidth, texW);
      gl.uniform1f(locs.u_texHeight, texH);
      gl.uniform1f(locs.u_inverse, inverse);
      setFftOutput(gl, locs, stage === logN - 1 && parity === 0 ? outputScale : 0, outputChannels, laneMode);
    });
    parity = 1 - parity;
  }

  return parity;
}

/**
 * Execute a 2D forward FFT entirely on the GPU.
 *
 * @param {WebGLSignalAccumulator} inputAcc - Input accumulator (data in R=real, G=imag)
 * @param {WebGLSignalAccumulator} outputAcc - Output accumulator (will contain result)
 * @param {number} dimX - Data width (must be power of 2)
 * @param {number} dimY - Data height (must be power of 2)
 * @param {Object} options
 * @param {boolean} [options.zeroCentered=false] - Apply fftShift before/after
 * @param {string} [options.normalize='none'] - 'none', 'n', or 'root-n'
 * @param {boolean} [options.inverse=false] - true for inverse FFT
 * @param {{x: number, y: number}} [options.origin] - Input framebuffer origin, also used for output by default
 * @param {{x: number, y: number}} [options.outputOrigin] - Optional output framebuffer origin
 * @param {{isRealOnly?: boolean, isImagOnly?: boolean}} [options.outputChannels] - known final output channels; ordinary FFTs keep both
 * @param {boolean} [options.productPlanes] - forward yields two spectra, inverse reads two Hermitian products and joins their real fields
 * @returns {boolean} true on success
 */
export function gpuFFT2D(inputAcc, outputAcc, dimX, dimY, options = {}) {
  if (!inputAcc?.gl || !outputAcc?.gl || inputAcc.gl !== outputAcc.gl) {
    console.error('gpuFFT2D: accumulators must share the same WebGL context');
    return false;
  }

  if (!isPowerOf2(dimX) || !isPowerOf2(dimY)) {
    // Non-power-of-2: caller should fall back to CPU/WASM path
    return false;
  }

  const gl = inputAcc.gl;
  const { zeroCentered = false, normalize = 'none', inverse = false } = options;
  const inverseSign = inverse ? -1.0 : 1.0;
  const laneMode = !options.productPlanes ? 0 : !inverse ? 1 : normalize === 'n' ? -.5 : -1;

  const progs = getPrograms(inputAcc);
  const texW = inputAcc.width;
  const texH = inputAcc.height;

  // We use inputAcc and outputAcc as our ping-pong pair.
  // accA = inputAcc (starts with the data), accB = outputAcc
  const accA = inputAcc;
  const accB = outputAcc;
  let parity = 0; // 0 = data in accA, 1 = data in accB

  // Move the authored origin to storage (0, 0) before the transform.
  const origin = options.origin ?? (zeroCentered ? getGpuFftPreShift(dimX, dimY) : null);
  if (origin && (origin.x || origin.y)) {
    const src = parity === 0 ? accA : accB;
    const dst = parity === 0 ? accB : accA;
    renderPass(gl, dst, src, progs.fftShift, (locs) => {
      gl.uniform1f(locs.u_texWidth, texW);
      gl.uniform1f(locs.u_texHeight, texH);
      setFftOutput(gl, locs, 0);
      gl.uniform1f(locs.u_shiftX, origin.x);
      gl.uniform1f(locs.u_shiftY, origin.y);
    });
    parity = 1 - parity;
  }

  // ─── Row-wise 1D FFTs (horizontal) ───────────────────────────────────
  parity = fft1DPasses(gl, accA, accB, dimX, true, inverseSign, progs, parity, 0, undefined, laneMode);

  // Finalize on the last draw into the output. If the final transform/shift
  // lands in the input, one finishing copy moves both channels together.
  const scale = laneMode === -.5 ? 1 : getGpuFFTNormalizationScale(dimX, dimY, normalize);
  const outputOrigin = options.outputOrigin ?? origin;
  const shiftOutput = outputOrigin && (outputOrigin.x || outputOrigin.y);
  parity = fft1DPasses(gl, accA, accB, dimY, false, inverseSign, progs, parity, shiftOutput ? 0 : scale, options.outputChannels, laneMode);

  if (shiftOutput) {
    const shift = getGpuFftPostShift(dimX, dimY, outputOrigin);
    const src = parity === 0 ? accA : accB;
    const dst = parity === 0 ? accB : accA;
    renderPass(gl, dst, src, progs.fftShift, (locs) => {
      gl.uniform1f(locs.u_texWidth, texW);
      gl.uniform1f(locs.u_texHeight, texH);
      setFftOutput(gl, locs, parity === 0 ? scale : 0, options.outputChannels, laneMode);
      gl.uniform1f(locs.u_shiftX, shift.x);
      gl.uniform1f(locs.u_shiftY, shift.y);
    });
    parity = 1 - parity;
  }

  if (parity === 0) {
    renderPass(gl, outputAcc, inputAcc, progs.finish, locs => {
      setFftOutput(gl, locs, scale, options.outputChannels, laneMode);
    });
  }

  // Bump dataVersion on both accumulators:
  // - outputAcc: marks it as containing fresh FFT output
  // - inputAcc: signals that its original data was trashed during ping-pong
  //   (needed for cache invalidation in executeUnary2DGpu)
  // The shifted output is aligned to the display convention:
  // (0, 0) appears at screen coordinate floor(dim / 2), even though its raw
  // framebuffer/readback row is bottom-up.
  outputAcc._op2dSliceCoordinateMode = 'display';
  inputAcc.dataVersion++;
  outputAcc.dataVersion++;
  return true;
}

/**
 * Check if GPU FFT is available for the given dimensions.
 * Each axis must be a power of two; the axes need not have equal lengths.
 * @param {number} dimX
 * @param {number} dimY
 * @returns {boolean}
 */
export function isGpuFFTSupported(dimX, dimY) {
  return isPowerOf2(dimX) && isPowerOf2(dimY);
}
