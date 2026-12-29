import { CEPSTRUM_FLOOR } from '../../signals/operations/cepstrumDefinition.js';
import { PHASOR_FROM_TURNS_GLSL } from '../../gpuRuntime/reducedPhasorGLSL.js';
import { filterSourceKey, sameFilterSource } from './FrequencyFilterWorkspace.js';
import { finishAutocorrelation2D } from './finishAutocorrelation2D.js';
import { writeFftOutputCornerOrder } from './FftFramebufferBoundary2D.js';
import { borrowRangeTextureGpu } from './gpuScalarReduction2D.js';
import { SCALED_COMPLEX_GLSL } from '../../gpuRuntime/scaledComplexGLSL.js';
import { COMPLEX_REPRESENTATIONS_GLSL } from '../../gpuRuntime/complexRepresentationsGLSL.js';
/**
 * gpuFrequencyDomainTransforms2D.js — GPU-accelerated frequency-domain transforms
 *
 * Provides GPU fast paths for unary operations that use FFT:
 * autocorrelation, power spectrum, Hartley, Hilbert, cepstrum, frequency filter.
 *
 * Pattern: copy input → GPU FFT → per-pixel shader → [GPU IFFT] → output
 * Returns false if GPU path is not available (non-power-of-2, context lost, etc).
 */

import { WebGLSignalAccumulator } from '../../WebGLSignalAccumulator.js';
import { fftOutputOrigin2D } from '../../signals/coordinateOrder2D.js';
import { drawTwoTexturePass2D } from './textureDraw2D.js';
import { ContextResourceCache } from '../../gpuRuntime/ContextResourceCache.js';
import { gpuFFT2D, isGpuFFTSupported } from '../../fft/gpu-fft2d.js';
import { VS_QUAD_PASSTHROUGH } from '../../shaders/common.js';
import { getSignalTextureRegion } from '../../gpuRuntime/readSignalRegion.js';

import { POINTWISE_REGION_2D, setPointwiseRegions2D } from '../../gpuRuntime/pointwiseRegion2D.js';
import { unwrapCepstrumPhaseGpu } from './gpuCepstrumPhase2D.js';
import { Normalize2DOp } from '../unary/Normalize2DOp.js';

const energyNormalizer = new Normalize2DOp({ mode: 'energy' });
const cepstrumNormalizer = new Normalize2DOp({ mode: 'peak' });

// ────── Fragment Shaders ──────────────────────────────────────────────────

// Squared magnitude: |z|² = re² + im²
const FS_SQUARED_MAG = `#version 300 es
precision highp float;
uniform highp sampler2D u_source;
uniform bool u_autocorrelation;
uniform ivec2 u_inputOrigin;
uniform ivec2 u_outputOrigin;
uniform ivec2 u_size;
in vec2 v_uv;
out vec4 outColor;
void main() {
    ivec2 p = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, u_size))) {
        outColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
    }
    vec4 val = texelFetch(u_source, p + u_inputOrigin, 0);
    float magSq = val.r * val.r + val.g * val.g;
    if (u_autocorrelation) {
        // For the two real inputs A, B of A+iB the real autocorrelation
        // spectrum is |Â|²+|B̂|². Its imaginary field has the purely
        // imaginary spectrum B̂ conj(Â) - Â conj(B̂).
        float crossTerm = 2.0 * (val.a * val.r - val.b * val.g);
        outColor = vec4(magSq + dot(val.ba, val.ba), 0.0, 0.0, crossTerm);
        return;
    }
    outColor = vec4(magSq, 0.0, 0.0, 1.0);
}`;

// For each real signal the cas sum is Re(FFT) - Im(FFT). Never subtract
// values from different input channels to recover a weaker one.
const FS_HARTLEY = `#version 300 es
precision highp float;
uniform highp sampler2D u_texA;
uniform highp sampler2D u_texB;
uniform ivec2 u_size;
uniform ivec2 u_inputOrigin;
uniform ivec2 u_outputOrigin;
uniform ivec2 u_center;
uniform bvec2 u_channels;
out vec4 outColor;
void main() {
    ivec2 p = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, u_size))) {
        outColor = vec4(0.0); return;
    }
    ivec2 source = p + u_inputOrigin;
    vec2 a = texelFetch(u_texA, source, 0).rg;
    vec2 b = texelFetch(u_texB, source, 0).rg;
    // Both sines are identically zero at self-conjugate bins.
    bool self = all(equal((2 * u_center - p + u_size) % u_size, p));
    vec2 result = self ? vec2(a.r, b.r) : vec2(a.r - a.g, b.r - b.g);
    outColor = vec4(mix(vec2(0.0), result, u_channels), 0.0, 1.0);
}`;

// Both spectra use the same scalar gain. Fold each unshifted bin onto
// its absolute distance from DC independently on each axis.
const FS_REAL_MASK_MULTIPLY = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_texA;
uniform highp sampler2D u_texB;
uniform ivec2 u_passband;
out vec4 outColor;
void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    ivec2 q = min(p, textureSize(u_texA, 0) - p);
    float gain;
    if (u_passband.x >= 0) {
        int r2 = q.x * q.x + q.y * q.y;
        gain = r2 >= u_passband.x && r2 < u_passband.y ? 1.0 : 0.0;
    } else {
        gain = texelFetch(u_texB, q, 0).r;
    }
    outColor = texelFetch(u_texA, p, 0) * gain;
}`;

// The input thumbnail shows log10(1 + |unitary FFT|), not power or dB.
// Restore sqrt(N) here after a 1/N transform so even a bright DC peak
// need not fit in a float before taking its logarithm.
const FS_FILTER_SPECTRUM = `#version 300 es
precision highp float;
uniform highp sampler2D u_source;
uniform float u_sqrtN;
${POINTWISE_REGION_2D}
${SCALED_COMPLEX_GLSL}
out vec4 outColor;
float logSpectrum(vec2 z) {
    float scale = max(abs(z.r), abs(z.g));
    if (scale == 0.0) return 0.0;
    float factor = length(scaleComplex(z, scale)) * u_sqrtN;
    if (scale > 1.0e19) return log(scale) + log(factor);
    float x = scale * factor;
    // Avoid cancellation when 1 + x rounds to (or close to) 1.
    if (x < 0.25) {
        // log(1+x) = 2 atanh(x/(2+x)). Here |t| < 1/9.
        float t = x / (2.0 + x);
        float t2 = t * t;
        return 2.0 * t * (1.0 + t2 * (1.0/3.0 + t2 * (0.2 + t2 / 7.0)));
    }
    return log(1.0 + x);
}
void main() {
    ivec2 p = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, u_logicalSize))) {
        outColor = vec4(0.0); return;
    }
    vec2 z = texelFetch(u_source, p + u_inputOrigin, 0).rg;
    outColor = vec4(logSpectrum(z) / log(10.0), 0.0, 0.0, 1.0);
}`;

// The paired FFT uses both complex lanes for data. Exact powers of two
// leave room for all butterfly stages without losing very small fields.
const FS_FILTER_FIELD = `#version 300 es
precision highp float;
uniform highp sampler2D u_texA;
uniform highp sampler2D u_texB;
uniform highp sampler2D u_range;
uniform bool u_prepare;
uniform bool u_analytic;
${POINTWISE_REGION_2D}
out vec4 outColor;
void main() {
    ivec2 p = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, u_logicalSize))) {
        outColor = vec4(0.0); return;
    }
    const float unit = 1099511627776.0; // 2^40
    vec4 range = abs(texelFetch(u_range, ivec2(0), 0));
    vec2 peak = max(range.rg, range.ba);
    vec2 scale = mix(vec2(1.0), vec2(1.0/unit), greaterThan(peak, vec2(unit*unit)));
    scale = mix(scale, vec2(unit), lessThan(peak, vec2(1.0/(unit*unit))));
    vec2 f = texelFetch(u_texA, p + u_inputOrigin, 0).rg;
    if (u_prepare) {
        outColor = vec4(f * scale, 0.0, 1.0);
        return;
    }
    vec2 h = texelFetch(u_texB, p + u_inputOriginB, 0).rg / scale;
    outColor = vec4(u_analytic ? f + vec2(-h.g, h.r) : h, 0.0, 1.0);
}`;

// Complex log: two modes
// mode 0 (real cepstrum): log magnitude, zero phase
// mode 1: log magnitude and principal phase, unwrapped in the next GPU passes.
const FS_COMPLEX_LOG = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_source;
uniform int u_mode;
uniform float u_logInputScale;
uniform ivec2 u_origin;
uniform ivec2 u_taps;
${POINTWISE_REGION_2D}
out vec4 outColor;
${COMPLEX_REPRESENTATIONS_GLSL}
${PHASOR_FROM_TURNS_GLSL}
ivec2 site(int i) {
    return ivec2(i % u_logicalSize.x, i / u_logicalSize.x);
}
vec2 rotateTap(vec2 z, ivec2 k, ivec2 delta) {
    // Both GPU FFT axes are powers of two. Reduce before converting to
    // floating point so opposing terms at a quarter turn cancel exactly.
    ivec2 r = (k * delta) & (u_logicalSize - 1);
    vec2 cycles = vec2(r) / vec2(u_logicalSize);
    vec2 root = phasorFromTurns(-cycles.x - cycles.y);
    return vec2(z.x * root.x - z.y * root.y, z.y * root.x + z.x * root.y);
}
void main() {
    ivec2 p = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, u_logicalSize))) {
        outColor = vec4(0.0); return;
    }
    vec2 val;
    if (u_taps.x < 0) {
        val = texelFetch(u_source, p + u_inputOrigin, 0).rg;
    } else {
        ivec2 a = site(u_taps.x);
        val = texelFetch(u_source, a + u_inputOrigin, 0).rg;
        if (u_taps.y < 0) {
            // A single impulse contributes only at zero quefrency.
            if (any(notEqual(p, u_origin))) { outColor = vec4(0.0); return; }
        } else {
            ivec2 b = site(u_taps.y), k = p - u_origin;
            vec2 other = texelFetch(u_source, b + u_inputOrigin, 0).rg;
            // With unequal amplitudes, factor out the dominant tap's
            // delay before phase unwrapping. The samples are peak-scaled.
            float powerA = dot(val, val), powerB = dot(other, other);
            if (u_mode == 1 && powerA != powerB) {
                val = powerA > powerB ? val + rotateTap(other, k, b - a)
                                      : other + rotateTap(val, k, a - b);
            } else {
                val = rotateTap(val + rotateTap(other, k, b - a), k, a - u_origin);
            }
        }
    }
    float re = val.r;
    float im = val.g;
    float scale = max(abs(re), abs(im));
    vec2 unit = scale == 0.0 ? vec2(0.0) : scaleComplex(vec2(re, im), scale);
    float logMag = scale == 0.0 ? log(${CEPSTRUM_FLOOR})
        : max(log(scale) + 0.5 * log(dot(unit, unit)) + u_logInputScale, log(${CEPSTRUM_FLOOR}));
    if (u_mode == 0) {
        outColor = vec4(logMag, 0.0, 0.0, 1.0);
    } else {
        float phase = complexPhaseFromDirection(val, unit);
        outColor = vec4(logMag, phase, 0.0, 1.0);
    }
}`;

// Hilbert filter: multiply each real field's spectrum by -i·sgn(ω).
// Y-first half-plane, excluding only self-conjugate discrete frequencies.
const FS_HILBERT_FILTER = `#version 300 es
precision highp float;
uniform highp sampler2D u_source;
uniform float u_dimX;
uniform float u_dimY;
uniform vec2 u_origin;
uniform float u_yDirection;
out vec4 outColor;
void main() {
    vec2 pixel = floor(gl_FragCoord.xy) - u_origin;
    vec2 offset = pixel * vec2(1.0, u_yDirection);
    vec2 q = mod(offset + vec2(u_dimX, u_dimY), vec2(u_dimX, u_dimY));
    bool selfX = q.x == 0.0 || 2.0 * q.x == u_dimX;
    bool selfY = q.y == 0.0 || 2.0 * q.y == u_dimY;
    if (selfX && selfY) {
        outColor = vec4(0.0);
    } else {
        bool isPositive = selfY ? 2.0 * q.x < u_dimX : 2.0 * q.y < u_dimY;
        float sign = isPositive ? -1.0 : 1.0;
        vec4 val = texelFetch(u_source, ivec2(gl_FragCoord.xy), 0);
        outColor = sign * vec4(-val.g, val.r, -val.a, val.b);
    }
}`;

// ────── Shader Cache (per GL context) ─────────────────────────────────────

const shaderCache = new ContextResourceCache();

function getShaders(acc) {
  let progs = shaderCache.get(acc.gl);
  if (progs) return progs;

  progs = {
    squaredMag: acc.createProgram(VS_QUAD_PASSTHROUGH, FS_SQUARED_MAG),
    hartley: acc.createProgram(VS_QUAD_PASSTHROUGH, FS_HARTLEY),
    filterField: acc.createProgram(VS_QUAD_PASSTHROUGH, FS_FILTER_FIELD),
    realMaskMultiply: acc.createProgram(VS_QUAD_PASSTHROUGH, FS_REAL_MASK_MULTIPLY),
    complexLog: acc.createProgram(VS_QUAD_PASSTHROUGH, FS_COMPLEX_LOG),
    hilbertFilter: acc.createProgram(VS_QUAD_PASSTHROUGH, FS_HILBERT_FILTER),
  };
  shaderCache.set(acc.gl, progs);
  return progs;
}

// ────── Scratch Management ────────────────────────────────────────────────

const scratchByGL = new ContextResourceCache(entry => {
  for (const acc of entry.accs) acc.dispose();
});

export function disposeFrequencyTransformScratch(gl) {
  scratchByGL.delete(gl);
}

function createScratchAcc(refAcc, dimX, dimY) {
  const acc = new WebGLSignalAccumulator({ sharedContext: refAcc });
  let ready = false;
  try {
    if (!acc.init()) return null;
    // The FFT and mask passes index unpadded scratch textures directly.
    // All external transfers use explicit source/destination origins.
    acc.allowNonSquare = true;
    acc.resize(dimX, dimY);
    ready = acc.isSupported && !acc.contextLost;
    return ready ? acc : null;
  } finally {
    if (!ready) acc.dispose();
  }
}

function ensureScratch(refAcc, dimX, dimY, count, keepFilter = false) {
  const gl = refAcc?.gl;
  if (!gl) return null;

  let entry = scratchByGL.get(gl);
  if (!entry) entry = { accs: [], dimX: 0, dimY: 0 };

  // Every other user of this workspace may overwrite either texture.
  // Revoke the previous spectrum before any write, even on a failed pass.
  if (!keepFilter || entry.dimX !== dimX || entry.dimY !== dimY) entry.filterSource = null;

  // Resize existing if dimensions changed
  if (entry.dimX !== dimX || entry.dimY !== dimY) {
    let resized = false;
    try {
      for (const acc of entry.accs) {
        acc.resize(dimX, dimY);
        if (!acc.isSupported || acc.contextLost) return null;
      }
      entry.dimX = dimX;
      entry.dimY = dimY;
      resized = true;
    } finally {
      if (!resized) scratchByGL.delete(gl);
    }
  }

  // Allocate more if needed
  const previousCount = entry.accs.length;
  let complete = false;
  try {
    while (entry.accs.length < count) {
      const acc = createScratchAcc(refAcc, dimX, dimY);
      if (!acc) return null;
      entry.accs.push(acc);
    }
    complete = true;
  } finally {
    if (!complete) for (const acc of entry.accs.splice(previousCount)) acc.dispose();
  }

  scratchByGL.set(gl, entry);
  for (const acc of entry.accs) acc.setZeroCentered(refAcc.zeroCentered ?? true);
  return entry;
}

// ────── Helpers ───────────────────────────────────────────────────────────

function checkPrereqs(inputAcc, outputAcc) {
  if (!inputAcc || !outputAcc) return false;
  const dimX = outputAcc.dimX || outputAcc.width;
  const dimY = outputAcc.dimY || outputAcc.height;
  if (!isGpuFFTSupported(dimX, dimY)) return false;
  if (!inputAcc.gl || inputAcc.gl !== outputAcc.gl) return false;
  if (inputAcc.contextLost || outputAcc.contextLost) return false;
  return true;
}

function copyComplex(src, dst) {
  dst.computeRealImagFrom(src, { polar: false, zeroCentered: dst.zeroCentered });
}

/** Draw a fullscreen pass reading from one source texture. */
function renderPass1(gl, destAcc, srcTex, prog, setUniforms) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, destAcc.fbo);
  gl.viewport(0, 0, destAcc.width, destAcc.height);
  gl.disable(gl.BLEND);
  gl.colorMask(true, true, true, true);
  gl.useProgram(prog.handle);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, srcTex);
  gl.uniform1i(prog.locs.u_source, 0);
  if (setUniforms) setUniforms(prog.locs);
  destAcc.drawQuad(prog);
}

function renderSquaredMagnitude(gl, output, input, program, autocorrelation = false) {
  renderPass1(gl, output, input.accumTexture, program, (locs) => {
    const source = getSignalTextureRegion(input), dest = getSignalTextureRegion(output);
    gl.uniform1i(locs.u_autocorrelation, autocorrelation ? 1 : 0);
    gl.uniform2i(locs.u_inputOrigin, source.x, source.y);
    gl.uniform2i(locs.u_outputOrigin, dest.x, dest.y);
    gl.uniform2i(locs.u_size, output.dimX, output.dimY);
  });
}

// ────── Exported GPU Operations ───────────────────────────────────────────

/**
 * GPU autocorrelation: IFFT(|FFT(f)|²)
 * @param {string} [options.ifftNormalize='n'] - IFFT normalization: 'none', 'n', 'root-n'
 */
export function autocorrelate2DGpu(inputAcc, outputAcc, { zeroCentered = true, yAxisMode = 'math', ifftNormalize = 'n', normalizeInput = false } = {}) {
  if (!checkPrereqs(inputAcc, outputAcc)) return false;

  const dimX = outputAcc.dimX || outputAcc.width;
  const dimY = outputAcc.dimY || outputAcc.height;
  const gl = inputAcc.gl;

  const scratch = ensureScratch(outputAcc, dimX, dimY, 2);
  if (!scratch) return false;
  const [s1, s2] = scratch.accs;
  const shaders = getShaders(outputAcc);

  let factor;
  if (normalizeInput) {
    factor = energyNormalizer.executeWithFactor(inputAcc, s1);
    if (!factor) return false;
  } else {
    copyComplex(inputAcc, s1);
  }

  const origin = fftOutputOrigin2D(dimX, dimY, zeroCentered, yAxisMode);
  if (!gpuFFT2D(s1, s2, dimX, dimY, { origin, normalize: 'none', productPlanes: true }))
    return false;

  renderSquaredMagnitude(gl, s1, s2, shaders.squaredMag, true);
  s1.dataVersion++;

  if (!gpuFFT2D(s1, normalizeInput ? s2 : outputAcc, dimX, dimY,
    { origin, normalize: ifftNormalize, inverse: true, productPlanes: true })) return false;
  return !normalizeInput || finishAutocorrelation2D(s2, outputAcc, origin, inputAcc, { uniquePeak: factor.uniquePeak });
}

// The FFT alternates writes between its two textures. A standalone caller
// owns the input and can reuse it for other calculations. Stage a copy on
// the GPU and keep any padding outside both transform axes.
export function withPrivateFFTInput(input, output, transform) {
  const { dimX, dimY, zeroCentered } = output;
  const padded = output.width !== dimX || output.height !== dimY;
  const scratch = ensureScratch(output, dimX, dimY, padded ? 2 : 1);
  if (!scratch) throw new Error('Cannot allocate working storage for the Fourier transform.');
  const [copy, other] = scratch.accs;
  copy.computeRealImagFrom(input, { polar: false, zeroCentered });
  const target = padded ? other : output;
  target.setZeroCentered(zeroCentered);
  const ok = transform(copy, target);
  if (ok && padded) {
    output.computeRealImagFrom(target, { polar: false, zeroCentered });
    output._op2dRangeScale = target._op2dRangeScale;
    output._op2dRangeScaleSource = target._op2dRangeScaleSource;
  }
  return ok;
}

// The OpenCV transform returns a corner-ordered array. Use the very same
// coefficient publication on both FFT paths, including odd rectangles.
export function writeNormalizedAutocorrelation2D(input, output, real, imag, yAxisMode) {
  const { dimX, dimY, zeroCentered } = output;
  const scratch = ensureScratch(output, dimX, dimY, 1);
  if (!scratch) return false;
  writeFftOutputCornerOrder(scratch.accs[0], real, imag, yAxisMode);
  const origin = fftOutputOrigin2D(dimX, dimY, zeroCentered, yAxisMode);
  return finishAutocorrelation2D(scratch.accs[0], output, origin, input);
}

// The FFT consumes both scratch textures. Finish the spectrum in the
// caller's target before any other operation can reuse them.
function renderSpectrum(inputAcc, outputAcc, { zeroCentered = true, yAxisMode = 'math', fftNormalize = 'root-n' }, filterPreview) {
  if (!checkPrereqs(inputAcc, outputAcc)) return false;

  const dimX = outputAcc.dimX || outputAcc.width;
  const dimY = outputAcc.dimY || outputAcc.height;
  const gl = inputAcc.gl;

  const scratch = ensureScratch(outputAcc, dimX, dimY, 2);
  if (!scratch) return false;
  const [s1, s2] = scratch.accs;
  const shaders = getShaders(outputAcc);

  copyComplex(inputAcc, s1);

  const origin = fftOutputOrigin2D(dimX, dimY, zeroCentered, yAxisMode);
  if (!gpuFFT2D(s1, s2, dimX, dimY, { origin, normalize: fftNormalize, inverse: false }))
    return false;

  if (filterPreview) {
    const program = shaders.filterSpectrum ??= outputAcc.createProgram(VS_QUAD_PASSTHROUGH, FS_FILTER_SPECTRUM);
    renderPass1(gl, outputAcc, s2.accumTexture, program, locs => {
      setPointwiseRegions2D(gl, program, s2, outputAcc);
      gl.uniform1f(locs.u_sqrtN, Math.sqrt(dimX * dimY));
    });
  } else {
    renderSquaredMagnitude(gl, outputAcc, s2, shaders.squaredMag);
  }
  outputAcc.dataVersion++;
  outputAcc._op2dSliceCoordinateMode = s2._op2dSliceCoordinateMode || 'display';
  return true;
}

/** GPU power spectrum: |FFT(f)|² */
export function powerSpectrum2DGpu(inputAcc, outputAcc, options = {}) {
  return renderSpectrum(inputAcc, outputAcc, options, false);
}

export function filterSpectrum2DGpu(inputAcc, outputAcc, zeroCentered, yAxisMode) {
  return renderSpectrum(inputAcc, outputAcc, { zeroCentered, yAxisMode, fftNormalize: 'n' }, true);
}

/** GPU Hartley transform. A declared single channel needs only one FFT. */
export function hartley2DGpu(inputAcc, outputAcc, { zeroCentered = true, yAxisMode = 'math', fftNormalize = 'root-n' } = {}) {
  if (!checkPrereqs(inputAcc, outputAcc)) return false;

  const dimX = outputAcc.dimX || outputAcc.width;
  const dimY = outputAcc.dimY || outputAcc.height;
  const gl = inputAcc.gl;
  const real = inputAcc.isImagOnly !== true, imag = inputAcc.isRealOnly !== true;
  const scratch = ensureScratch(outputAcc, dimX, dimY, real && imag ? 3 : 2);
  if (!scratch) return false;
  const [input, first, second] = scratch.accs;
  const origin = fftOutputOrigin2D(dimX, dimY, zeroCentered, yAxisMode);
  const transform = (channel, target) => {
    input.clear();
    input.copyChannelFrom(inputAcc, channel, 'real');
    input.dataVersion++;
    return gpuFFT2D(input, target, dimX, dimY, { origin, normalize: fftNormalize, inverse: false });
  };
  const a = first, b = real && imag ? second : first;
  if ((real && !transform('real', a)) || (imag && !transform('imag', b))) return false;

  const sourceRegion = getSignalTextureRegion(first);
  const outputRegion = getSignalTextureRegion(outputAcc);
  const { hartley } = getShaders(outputAcc);
  drawTwoTexturePass2D(gl, outputAcc, a.accumTexture, b.accumTexture, hartley, locs => {
    gl.uniform2i(locs.u_channels, real, imag);
    gl.uniform2i(locs.u_size, dimX, dimY);
    gl.uniform2i(locs.u_inputOrigin, sourceRegion.x, sourceRegion.y);
    gl.uniform2i(locs.u_outputOrigin, outputRegion.x, outputRegion.y);
    gl.uniform2i(locs.u_center, origin.x, origin.y);
  });
  outputAcc.dataVersion++;
  outputAcc._op2dSliceCoordinateMode = first._op2dSliceCoordinateMode || 'display';
  return true;
}

/**
 * GPU Hilbert transform: IFFT(-i·sgn(ω) · FFT(f))
 * @param {boolean} [options.analytic=false] - Return analytic signal (f + i·Ĥ{f})
 */
export function hilbert2DGpu(inputAcc, outputAcc, { yAxisMode = 'math', analytic = false } = {}) {
  return filterRealPlanes(inputAcc, outputAcc, { yAxisMode, analytic });
}

function filterRealPlanes(inputAcc, outputAcc, { yAxisMode, analytic = false, filterMask }) {
  if (!checkPrereqs(inputAcc, outputAcc)) return false;

  const dimX = outputAcc.dimX || outputAcc.width;
  const dimY = outputAcc.dimY || outputAcc.height;
  const gl = inputAcc.gl;

  // With an unpadded destination the masked planes can start the inverse
  // there. It finishes in s1, leaving the original spectrum in s2 without
  // a third full-size allocation. Padded outputs cannot host an FFT stage.
  const source = filterMask && outputAcc.width === dimX && outputAcc.height === dimY &&
    inputAcc.accumTexture !== outputAcc.accumTexture ? filterSourceKey(inputAcc) : null;
  const retain = !!source;
  const scratch = ensureScratch(outputAcc, dimX, dimY, 2, retain);
  if (!scratch) return false;
  const [s1, s2] = scratch.accs;
  const shaders = getShaders(outputAcc);

  const range = borrowRangeTextureGpu(inputAcc);
  if (!range) return false;
  const field = (target, filtered, prepare) => {
    const shader = shaders.filterField;
    drawTwoTexturePass2D(gl, target, inputAcc.accumTexture, filtered.accumTexture, shader, locs => {
      setPointwiseRegions2D(gl, shader, inputAcc, target, filtered);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, range);
      gl.uniform1i(locs.u_range, 2);
      gl.uniform1i(locs.u_prepare, prepare);
      gl.uniform1i(locs.u_analytic, analytic);
    });
    target.dataVersion++;
  };

  // A periodic multiplier commutes with translation. The packed forward
  // spectra depend on the staged texture and its sampled region, not the
  // filter parameters. Always borrow a current range for the final scaling.
  const previous = scratch.filterSource;
  scratch.filterSource = null;
  if (!sameFilterSource(previous, source)) {
    field(s1, s2, true);
    // Transform the two real planes independently so a strong component
    // cannot replace a weak neighbor with roundoff.
    if (!gpuFFT2D(s1, s2, dimX, dimY, { productPlanes: true, normalize: 'none' })) return false;
  }
  const masked = retain ? outputAcc : s1;
  const filtered = retain ? s1 : s2;

  if (filterMask) {
    // A rectangular filter needs only two integers. Give its unused
    // sampler a complete texture without allocating or uploading a mask.
    // Smooth gains use the private R32F upload texture directly.
    const { data, width, height, contentKey, start = -1, end = -1 } = filterMask;
    const mask = data ? s1.getScalarUploadTexture(data, width, height, contentKey) : s2.accumTexture;
    drawTwoTexturePass2D(gl, masked, s2.accumTexture, mask, shaders.realMaskMultiply,
      locs => gl.uniform2i(locs.u_passband, start, end));
  } else {
    renderPass1(gl, s1, s2.accumTexture, shaders.hilbertFilter, (locs) => {
      const region = getSignalTextureRegion(s1);
      gl.uniform2f(locs.u_origin, region.x, region.y);
      gl.uniform1f(locs.u_dimX, dimX);
      gl.uniform1f(locs.u_dimY, dimY);
      gl.uniform1f(locs.u_yDirection, yAxisMode === 'image' ? -1 : 1);
    });
  }
  masked.dataVersion++;

  if (!gpuFFT2D(masked, filtered, dimX, dimY,
    { productPlanes: true, normalize: 'n', inverse: true })) return false;
  field(outputAcc, filtered, false);
  scratch.filterSource = source;
  outputAcc._op2dSliceCoordinateMode = filtered._op2dSliceCoordinateMode || inputAcc._op2dSliceCoordinateMode || 'display';
  return true;
}

/**
 * GPU cepstrum: inverse DFT of log magnitude, optionally with unwrapped phase.
 * DANGEROUS ALTERNATIVE CODEPATH: Float32 GPU phase scans implement the same
 * row-then-column unwrap/delay convention as cepstrumPhase.js. Parallel scans
 * keep power-of-two fields on GPU; the existing OpenCV route supports other
 * dimensions. Independent analytic/DFT parity lives in cepstrum-contract-audit.js.
 * Remove the array route when the GPU supports all required FFT dimensions.
 * @param {boolean} [options.complex=false] - Complex cepstrum (preserves phase)
 */
export function cepstrum2DGpu(inputAcc, outputAcc, { zeroCentered = true, complex = false, yAxisMode = 'math' } = {}) {
  if (!checkPrereqs(inputAcc, outputAcc)) return false;

  const dimX = outputAcc.dimX || outputAcc.width;
  const dimY = outputAcc.dimY || outputAcc.height;
  const gl = inputAcc.gl;

  const scratch = ensureScratch(outputAcc, dimX, dimY, 2);
  if (!scratch) return false;
  const [s1, s2] = scratch.accs;
  const shaders = getShaders(outputAcc);

  // Positive peak scaling bounds FFT intermediates; restore it before flooring
  // the logarithm so this remains the same cepstrum, including tiny inputs.
  const factor = cepstrumNormalizer.executeWithFactor(inputAcc, s1);
  if (!factor) return false;
  const origin = fftOutputOrigin2D(dimX, dimY, zeroCentered, yAxisMode);
  // A known pair has a closed-form spectrum. Computing the relative
  // phase on the integer grid keeps exact cancellations at zero.
  const taps = factor.taps;
  const single = taps?.second === -1;
  if (!taps && !gpuFFT2D(s1, s2, dimX, dimY, { origin, normalize: 'none', inverse: false })) return false;

  const src = taps ? s1 : s2;
  const dst = single ? outputAcc : taps ? s2 : s1;
  renderPass1(gl, dst, src.accumTexture, shaders.complexLog, locs => {
    setPointwiseRegions2D(gl, shaders.complexLog, src, dst);
    gl.uniform1i(locs.u_mode, complex ? 1 : 0);
    gl.uniform2i(locs.u_origin, origin.x, origin.y);
    gl.uniform2i(locs.u_taps, taps?.first ?? -1, taps?.second ?? -1);
    gl.uniform1f(locs.u_logInputScale, Math.log(factor.scale) - Math.log(factor.inverseNorm));
  });
  dst.dataVersion++;
  if (single) return true;

  const logSpectrum = complex ? unwrapCepstrumPhaseGpu(dst, src, zeroCentered, yAxisMode) : dst;
  if (!logSpectrum) return false;
  return gpuFFT2D(logSpectrum, outputAcc, dimX, dimY, { origin, normalize: 'n', inverse: true });
}

/**
 * Real radial mask stored as a passband [start, end) in squared bins
 * or as gains for nonnegative bin distances along both axes.
 * Both this mask and the directional Hilbert mask preserve conjugate
 * symmetry of each input plane. An arbitrary real mask need not do so.
 */
export function frequencyFilter2DGpu(inputAcc, outputAcc, filterMask) {
  if (!filterMask) return false;
  return filterRealPlanes(inputAcc, outputAcc, { filterMask });
}
