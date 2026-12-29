/**
 * Canonical GPU Fractional Fourier stack for Operation1D.
 *
 * The output stays in one shared-context WebGL accumulator. Normal interaction
 * never reads the full field back to the CPU; consumers may render the texture
 * directly or read one selected alpha row.
 */

import { VS_QUAD_PASSTHROUGH } from '../../shaders/common.js';
import { reduceDisplayRangeGpu } from '../../operations2d/util/gpuScalarReduction2D.js';
import { GpuSignalFrames } from '../../gpuRuntime/GpuSignalFrames.js';
import { copyReadbackToScreenRegion } from '../coordinateOrder2D.js';
import { binary64Units, binary64UnitDivider } from '../../math/binaryParts.js';
import { sinusoidPhaseOffset } from '../generators/sinusoidParameters.js';

export const FRFT_RESULT_KIND = 'stack2d';
export const FRFT_OPERATION_ID = 'frft';
export const FRFT_MAX_SIGNAL_LENGTH = 2048;
export const FRFT_MAX_DIRECT_ACCUMULATIONS = 200_000_000;

export function normalizeFrFTParams(params = {}) {
  const { angleCount = 41, alphaMin = 0, alphaMax = Math.PI } = params;
  if (!Number.isInteger(angleCount) || angleCount < 2 || angleCount > 361) {
    throw new Error('Fractional Fourier Transform requires 2–361 integer angle samples.');
  }
  if (!Number.isFinite(alphaMin) || !Number.isFinite(alphaMax)) {
    throw new Error('Fractional Fourier Transform requires finite angles in radians.');
  }
  return { angleCount, alphaMin, alphaMax };
}

export function validateFrFTWorkload(signalLength, angleCount) {
  if (!Number.isInteger(signalLength) || signalLength < 1) {
    throw new Error('Fractional Fourier Transform requires a positive integer input length.');
  }
  if (signalLength > FRFT_MAX_SIGNAL_LENGTH) {
    throw new Error(`Fractional Fourier Transform supports input lengths up to ${FRFT_MAX_SIGNAL_LENGTH}.`);
  }
  normalizeFrFTParams({ angleCount });
  const accumulations = signalLength * signalLength * angleCount;
  if (accumulations > FRFT_MAX_DIRECT_ACCUMULATIONS) {
    const maximumAngles = Math.max(2, Math.floor(FRFT_MAX_DIRECT_ACCUMULATIONS / (signalLength * signalLength)));
    throw new Error(
      `Fractional Fourier Transform supports at most ${maximumAngles} angles for input length ${signalLength}.`,
    );
  }
  return accumulations;
}

export function createFrFTAlphaCoordinates(params = {}) {
  const { angleCount, alphaMin, alphaMax } = normalizeFrFTParams(params);
  const alphas = new Float64Array(angleCount);
  if (alphaMin === alphaMax) return alphas.fill(alphaMin);
  // Round each inclusive angle once. A one-ulp change at a large angle
  // can change the entire row. The exact integer step is also safe when
  // subtracting opposite-sign finite endpoints would overflow a double.
  const intervals = angleCount - 1;
  const first = binary64Units(alphaMin);
  const step = binary64Units(alphaMax) - first;
  const divide = binary64UnitDivider(intervals);
  let sum = first * BigInt(intervals);
  alphas[0] = alphaMin;
  for (let row = 1; row < intervals; row++) {
    sum += step;
    alphas[row] = divide(sum);
  }
  alphas[intervals] = alphaMax;
  return alphas;
}

export function createFrFTCoordinateAxes(result) {
  return {
    x: {
      id: 'position',
      label: 'Sample coordinate',
      zeroCentered: true,
      count: result.dimX,
    },
    y: {
      id: 'alpha',
      label: 'Fractional angle',
      zeroCentered: false,
      count: result.dimY,
      min: result.alphaMin,
      max: result.alphaMax,
      units: 'radians',
    },
  };
}

export function createFrFTSignal2DPublication(result, symbolFormula) {
  if (!isFrFTStackResult(result) || !result.accumulator) {
    throw new Error('A canonical GPU FrFT result is required for live 2D publication.');
  }
  return {
    accumulator: result.accumulator,
    dataVersion: result.dataVersion,
    dimensionX: result.dimX,
    dimensionY: result.dimY,
    zeroCentered: result.zeroCentered,
    representation: 'complex',
    symbolFormula,
    minVal: result.range?.minVal,
    maxVal: result.range?.maxVal,
    isRealOnly: false,
    colorMode: 'complex-realImag',
    renderOptions: { presentMode: 'magnitude' },
    partAAccumulatorRef: result.accumulator,
    coordinateAxes: createFrFTCoordinateAxes(result),
    retain: result.retain,
  };
}

export function createFrFTExportSignal(result, readback, symbolFormula) {
  if (!isFrFTStackResult(result)) {
    throw new Error('A canonical GPU FrFT result is required for export.');
  }
  if (!readback?.real?.length || !readback?.imag?.length) {
    throw new Error('GPU FrFT output readback is unavailable.');
  }
  const real = copyReadbackToScreenRegion(
    readback.real,
    result.dimX,
    result.dimX,
    result.dimY,
  );
  const imag = copyReadbackToScreenRegion(
    readback.imag,
    result.dimX,
    result.dimX,
    result.dimY,
  );
  if (!real || !imag) throw new Error('GPU FrFT output row-order conversion failed.');
  return {
    real,
    imag,
    dimensionX: result.dimX,
    dimensionY: result.dimY,
    zeroCentered: result.zeroCentered,
    isRealOnly: false,
    minVal: result.range?.minVal,
    maxVal: result.range?.maxVal,
    symbolFormula,
    coordinateAxes: createFrFTCoordinateAxes(result),
  };
}

const FS_FRFT_PROJECT = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_input;
uniform highp sampler2D u_basis;
uniform int u_length;
out vec4 outColor;
void main() {
  int k = int(gl_FragCoord.x);
  vec2 sum = vec2(0.0);
  // Harper modes 0..floor(N/2) are even, the rest odd. Pair reflected
  // samples before accumulating so exact parity cancels even at large N.
  int origin = u_length / 2;
  float parity = k <= origin ? 1.0 : -1.0;
  for (int j = 0; j <= origin; j++) {
    int mirror = 2 * origin - j;
    float basis = texelFetch(u_basis, ivec2(j, k), 0).r;
    vec2 left = texelFetch(u_input, ivec2(j, 0), 0).rg;
    vec2 right = mirror < u_length && mirror != j
      ? parity * texelFetch(u_input, ivec2(mirror, 0), 0).rg : vec2(0.0);
    // Apply the common weight once. Separate products can leave a fused
    // multiply-add residual on a perfectly even or odd signal. Only halve
    // a pair whose sum could overflow and restore its weight afterwards.
    bvec2 large = greaterThan(max(abs(left), abs(right)), vec2(1.7e38));
    vec2 scale = mix(vec2(1.0), vec2(0.5), large);
    vec2 pair = left * scale + right * scale;
    sum += (pair * basis) * mix(vec2(1.0), vec2(2.0), large);
  }
  outColor = vec4(sum, 0.0, 1.0);
}
`;

const FS_FRFT_STACK = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_coefficients;
uniform highp sampler2D u_input;
uniform highp sampler2D u_basis;
uniform int u_length;
uniform int u_angleCount;
uniform highp sampler2D u_angles;
out vec4 outColor;
void main() {
  int outputIndex = int(gl_FragCoord.x);
  int row = min(u_angleCount - 1 - int(gl_FragCoord.y), textureSize(u_angles, 0).y - 1);
  // The order-zero factor is always (1,0). Its imaginary slot stores
  // +1 or -1 only for a whole or half turn. These two sums collapse to
  // a permutation. Do the mapping directly to preserve exact zeros.
  float mapping = texelFetch(u_angles, ivec2(0, row), 0).g;
  if (mapping != 0.0) {
    int source = mapping > 0.0 ? outputIndex : (2 * (u_length / 2) - outputIndex + u_length) % u_length;
    outColor = vec4(texelFetch(u_input, ivec2(source, 0), 0).rg, 0.0, 1.0);
    return;
  }
  vec2 sum = vec2(0.0);
  for (int k = 0; k < ${FRFT_MAX_SIGNAL_LENGTH}; k++) {
    if (k >= u_length) break;
    vec2 factor = texelFetch(u_angles, ivec2(k, row), 0).rg;
    vec2 c = texelFetch(u_coefficients, ivec2(k, 0), 0).rg;
    vec2 rotated = vec2(c.x*factor.x-c.y*factor.y, c.x*factor.y+c.y*factor.x);
    sum += texelFetch(u_basis, ivec2(outputIndex, k), 0).r * rotated;
  }
  outColor = vec4(sum, 0.0, 1.0);
}
`;

function createOutputAccumulator(sharedRoot, dimX, dimY) {
  const accumulator = sharedRoot.createSibling();
  try {
    accumulator.allowNonSquare = true;
    accumulator.resize(dimX, dimY);
    accumulator._op2dSliceCoordinateMode = 'display';
    return accumulator;
  } catch (error) {
    accumulator?.dispose();
    throw error;
  }
}

export class FrFTFramePressure extends Error {
  constructor(pool) {
    super('Fractional Fourier result is waiting for retained GPU readers.');
    this.pool = pool;
  }
}

export class GPUFractionalFourierExecutor {
  constructor({ acquireSharedContext, onSharedContextLost, onSharedContextRestored, acquireFrFTBasis }) {
    this.acquireSharedContext = acquireSharedContext;
    this.acquireFrFTBasis = acquireFrFTBasis;
    this.sharedRoot = null;
    this.outputAccumulator = null;
    this.frames = null;
    this.resultReader = null;
    this.program = null;
    this.inputTexture = null;
    this.inputBuffer = null;
    this.basisRequest = null;
    this.basis = null;
    this.basisTexture = null;
    this.angleTexture = null;
    this.angleParams = null;
    this.alphas = null;
    this.projectionProgram = null;
    this.coefficients = null;
    this.pendingBasis = null;
    this.disposed = false;
    this.dataVersion = 0;
    this.resourcesInvalid = false;
    this.unsubscribeContextLost = onSharedContextLost(() => {
      if (this.sharedRoot) this.resourcesInvalid = true;
    });
    this.unsubscribeContextRestored = onSharedContextRestored(() => {
      if (this.sharedRoot) this.resourcesInvalid = true;
    });
  }

  prepare(length) {
    validateFrFTWorkload(length, 2);
    if (this.disposed) return Promise.resolve(false);
    if (this.pendingBasis?.length === length) return this.pendingBasis.promise;
    this.cancelBasisSetup();
    if (this.basis?.length === length) return Promise.resolve(true);
    const request = this.acquireFrFTBasis(length);
    const promise = request.promise.then(basis => {
      if (this.pendingBasis?.request !== request) return false;
      this.pendingBasis = null;
      this.basisRequest?.release();
      this.basisRequest = request;
      this.basis = basis;
      this.angleParams = null; // Factors depend on the basis orders as well as the angle grid.
      const gl = this.sharedRoot?.gl;
      if (gl && this.basisTexture) gl.deleteTexture(this.basisTexture);
      this.basisTexture = null;
      return true;
    }, error => {
      if (this.pendingBasis?.request !== request) return false;
      this.pendingBasis = null;
      request.release();
      throw error;
    });
    this.pendingBasis = { length, request, promise };
    return promise;
  }

  cancelBasisSetup() {
    this.pendingBasis?.request.release();
    this.pendingBasis = null;
  }

  ensureContext() {
    if (this.sharedRoot?.contextLost) {
      throw new Error('Fractional Fourier Transform is waiting for the shared WebGL context to recover.');
    }
    if (this.sharedRoot?.gl) {
      if (this.resourcesInvalid) {
        // WebGL restoration invalidates every child resource. The shared root
        // owns the restored context; this executor recreates only its sibling
        // accumulator, program, and input texture on the next evaluation.
        this.outputAccumulator?.dispose();
        this.outputAccumulator = null;
        this.program = null;
        this.inputTexture = null;
        this.basisTexture = null;
        this.angleTexture = null;
        this.angleParams = null;
        this.projectionProgram = null;
        this.coefficients?.dispose();
        this.coefficients = null;
        this.inputTextureLength = 0;
        this.resourcesInvalid = false;
      }
      return;
    }
    this.contextLease = this.acquireSharedContext();
    this.sharedRoot = this.contextLease?.root;
    if (!this.sharedRoot?.gl) throw new Error('Fractional Fourier Transform requires WebGL2.');
    this.resourcesInvalid = false;
  }

  ensureOutput(dimX, dimY) {
    this.ensureContext();
    if (!this.outputAccumulator) {
      this.outputAccumulator = createOutputAccumulator(this.sharedRoot, dimX, dimY);
    } else if (this.outputAccumulator.dimX !== dimX || this.outputAccumulator.dimY !== dimY) {
      this.outputAccumulator.allowNonSquare = true;
      this.outputAccumulator.resize(dimX, dimY);
    }
    if (!this.program) {
      this.program = this.outputAccumulator.createProgram(VS_QUAD_PASSTHROUGH, FS_FRFT_STACK);
      if (!this.program) throw new Error('Could not compile the GPU FrFT program.');
    }
    if (!this.coefficients) this.coefficients = createOutputAccumulator(this.sharedRoot, dimX, 1);
    else if (this.coefficients.dimX !== dimX) this.coefficients.resize(dimX, 1);
    if (!this.projectionProgram) {
      this.projectionProgram = this.coefficients.createProgram(VS_QUAD_PASSTHROUGH, FS_FRFT_PROJECT);
      if (!this.projectionProgram) throw new Error('Could not compile the FrFT projection program.');
    }
    if (!this.basisTexture) {
      const gl = this.sharedRoot.gl;
      this.basisTexture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.basisTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, dimX, dimX, 0, gl.RED, gl.FLOAT, this.basis.centered);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
  }

  uploadAngles(params) {
    const previous = this.angleParams;
    if (previous && previous.angleCount === params.angleCount &&
        previous.alphaMin === params.alphaMin && previous.alphaMax === params.alphaMax) return;
    this.alphas = createFrFTAlphaCoordinates(params);
    // Parameter preparation only. Reduce before multiplying a large angle,
    // then round the unit factors once. Rounding the angle first magnifies
    // phase error in high modes, and shader trig varies across GPU backends.
    const { length, orders } = this.basis;
    const rows = params.alphaMin === params.alphaMax ? 1 : params.angleCount;
    const reuse = this.angleBuffer?.length === 2 * length * rows;
    if (!reuse) this.angleBuffer = new Float32Array(2 * length * rows);
    const factors = this.angleBuffer;
    const quarters = [1, 0, -1, 0];
    for (let row = 0; row < rows; row++) {
      let i = row * length * 2;
      const a = this.alphas[row];
      const { quadrant, residual } = sinusoidPhaseOffset(a);
      if (residual === 0) {
        if (quadrant % 2 === 0) {
          factors[i + 1] = quarters[quadrant];
          continue;
        }
        // Powers of ±i need no trigonometry or near-zero approximations.
        for (const order of orders) {
          factors[i++] = quarters[(quadrant * order) & 3];
          factors[i++] = quarters[(quadrant * order + 1) & 3];
        }
        continue;
      }
      const alpha = Math.atan2(Math.sin(a), Math.cos(a));
      for (const order of orders) {
        const phase = -alpha * order;
        factors[i++] = Math.cos(phase);
        factors[i++] = Math.sin(phase);
      }
    }
    const gl = this.sharedRoot.gl;
    if (!this.angleTexture) this.angleTexture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.angleTexture);
    // prepare() and context restoration both clear angleParams.
    if (previous && reuse) {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, length, rows, gl.RG, gl.FLOAT, factors);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, length, rows, 0, gl.RG, gl.FLOAT, factors);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    this.angleParams = params;
  }

  uploadInput(real, imag) {
    const gl = this.sharedRoot.gl;
    const length = real.length;
    const needed = length * 2;
    if (!this.inputBuffer || this.inputBuffer.length !== needed) {
      this.inputBuffer = new Float32Array(needed);
    }
    for (let index = 0; index < length; index += 1) {
      const re = real[index], im = imag == null ? 0 : imag[index];
      if (!Number.isFinite(Math.fround(re)) || !Number.isFinite(Math.fround(im))) {
        throw new Error('Fractional Fourier Transform requires finite samples representable in GPU single precision.');
      }
      this.inputBuffer[index * 2] = re;
      this.inputBuffer[index * 2 + 1] = im;
    }
    if (!this.inputTexture) this.inputTexture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.inputTexture);
    if (this.inputTextureLength !== length) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, length, 1, 0, gl.RG, gl.FLOAT, this.inputBuffer);
      this.inputTextureLength = length;
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, length, 1, gl.RG, gl.FLOAT, this.inputBuffer);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  execute(input, params = {}) {
    const real = input?.real;
    const imag = input?.imag;
    if (!real?.length) throw new Error('Fractional Fourier Transform requires a non-empty 1D input.');
    if (imag != null && imag.length !== real.length) {
      throw new Error('Fractional Fourier Transform requires matching real and imaginary channel lengths.');
    }
    const normalized = normalizeFrFTParams(params);
    const dimX = real.length;
    const dimY = normalized.angleCount;
    validateFrFTWorkload(dimX, dimY);
    if (this.disposed || this.basis?.length !== dimX) throw new Error('FrFT basis is not prepared for this input length.');
    this.ensureOutput(dimX, dimY);
    this.uploadInput(real, imag);
    this.uploadAngles(normalized);

    const gl = this.sharedRoot.gl;
    const accumulator = this.outputAccumulator;
    const program = this.program;
    gl.disable(gl.BLEND);
    gl.colorMask(true, true, true, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.coefficients.fbo);
    gl.viewport(0, 0, dimX, 1);
    gl.useProgram(this.projectionProgram.handle);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.basisTexture);
    gl.uniform1i(this.projectionProgram.locs.u_input, 0);
    gl.uniform1i(this.projectionProgram.locs.u_basis, 1);
    gl.uniform1i(this.projectionProgram.locs.u_length, dimX);
    this.coefficients.drawQuad(this.projectionProgram);
    gl.bindFramebuffer(gl.FRAMEBUFFER, accumulator.fbo);
    gl.viewport(0, 0, dimX, dimY);
    gl.disable(gl.BLEND);
    gl.colorMask(true, true, true, true);
    gl.useProgram(program.handle);
    gl.uniform1i(program.locs.u_input, 0);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.coefficients.accumTexture);
    gl.uniform1i(program.locs.u_coefficients, 3);
    gl.uniform1i(program.locs.u_basis, 1);
    gl.uniform1i(program.locs.u_length, dimX);
    gl.uniform1i(program.locs.u_angleCount, dimY);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.angleTexture);
    gl.uniform1i(program.locs.u_angles, 2);
    accumulator.drawQuad(program);
    accumulator.dataVersion += 1;
    this.dataVersion += 1;

    const display = reduceDisplayRangeGpu(accumulator);
    const range = display ? { minVal: display.minVal, maxVal: display.maxVal } : { minVal: -1, maxVal: 1 };
    const maxMagnitude = display?.maxMagnitude || 1;
    // Publish a retained GPU snapshot through the same bounded frame owner used
    // by ordinary 2D signals. Downstream readers must never see executor scratch
    // overwritten by the next edit. This copies textures; it does not redo math.
    this.frames ??= new GpuSignalFrames({ root: this.sharedRoot, sourceId: 'FrFT',
      maxBytes: 192 * 1024 * 1024, capacity: 4 });
    const publication = this.frames.tryPublish({ sources: [accumulator],
      dimensionX: dimX, dimensionY: dimY, zeroCentered: true });
    if (!publication) throw new FrFTFramePressure(this.frames);
    const reader = publication.retain('FrFT:current');
    const completedAccumulator = reader.storage.accumulators[0];
    completedAccumulator._op2dSliceCoordinateMode = 'display';
    this.resultReader?.release();
    this.resultReader = reader;
    return {
      kind: FRFT_RESULT_KIND,
      operationId: FRFT_OPERATION_ID,
      accumulator: completedAccumulator,
      retain: publication.retain,
      dimX,
      dimY,
      isRealOnly: false,
      zeroCentered: true,
      axisX: 'position',
      axisY: 'angle alpha',
      alphas: this.alphas,
      alphaMin: normalized.alphaMin,
      alphaMax: normalized.alphaMax,
      range,
      maxMagnitude,
      dataVersion: this.dataVersion,
    };
  }

  dispose() {
    this.disposed = true;
    this.cancelBasisSetup();
    this.basisRequest?.release();
    this.basisRequest = null;
    this.resultReader?.release();
    this.resultReader = null;
    this.frames?.close();
    this.frames = null;
    const gl = this.sharedRoot?.gl;
    if (gl && this.basisTexture) gl.deleteTexture(this.basisTexture);
    if (gl && this.projectionProgram?.handle) gl.deleteProgram(this.projectionProgram.handle);
    this.coefficients?.dispose();
    this.coefficients = null;
    this.basisTexture = null;
    this.projectionProgram = null;
    this.basis = null;
    if (gl && this.inputTexture) gl.deleteTexture(this.inputTexture);
    if (gl && this.angleTexture) gl.deleteTexture(this.angleTexture);
    this.angleTexture = null;
    this.angleParams = null;
    this.alphas = null;
    if (gl && this.program?.handle) gl.deleteProgram(this.program.handle);
    this.outputAccumulator?.dispose?.();
    this.inputTexture = null;
    this.program = null;
    this.outputAccumulator = null;
    this.inputBuffer = null;
    this.angleBuffer = null;
    this.contextLease?.release();
    this.contextLease = null;
    this.sharedRoot = null;
    this.unsubscribeContextLost?.();
    this.unsubscribeContextRestored?.();
    this.unsubscribeContextLost = null;
    this.unsubscribeContextRestored = null;
  }
}

export function isFrFTStackResult(result) {
  return result?.kind === FRFT_RESULT_KIND && result?.operationId === FRFT_OPERATION_ID;
}
