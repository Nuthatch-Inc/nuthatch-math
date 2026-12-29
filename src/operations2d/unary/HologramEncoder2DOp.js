import { hologramParameters, HOLOGRAM_MAX_OUTPUT_OPTIONS, DEFAULT_HOLOGRAM_MAX_OUTPUT_SIZE } from '../../signals/optics2d/hologramDefinition.js';
/**
 * HologramEncoder2DOp - Computer-generated hologram encoder
 *
 * Ported from Java SignalShow: HologramEncoderOp.java
 *
 * Takes a 2D signal in the frequency domain (the input's magnitude and phase
 * are used directly), quantizes the magnitude and phase, and encodes each
 * pixel into an 8×8 binary aperture cell, producing an output 8× larger
 * in each dimension.
 *
 * The hologram is a binary image where the aperture pattern for each cell
 * encodes both the magnitude (number of lit rows) and phase (column position)
 * of each frequency component.
 *
 * Three execution paths:
 * - GPU shader (direct): No error diffusion. Quantization + cell encoding in one shader pass.
 * - GPU shader (from quantized): Diffusion or reduced input. CPU quantizes, uploads small texture,
 *   shader does 8× expansion. Avoids large CPU allocation for the expanded output.
 * - CPU segments use a cell lookup table to keep adjacent array operations together.
 *
 * Parameters:
 * - errorDiffusion (boolean): Use error diffusion during quantization
 * - widerApertures (boolean): Use 3-pixel-wide apertures instead of 1-pixel
 */

import { VS_QUAD_PASSTHROUGH } from '../../shaders/common.js';
import { FS_HOLOGRAM_DIRECT } from '../shaders/hologram.js';
import { drawHologramCells, hologramCellVariants, packHologramCells, readHologramGrid } from '../util/gpuHologramCells.js';
import {
  hologramPhase,
  hologramMagnitude,
  quantizeMagPhase,
  buildHologramFast,
  getHologramSizing,
  resizeComplexByMaxMagnitude,
} from '../util/hologramCellEncode.js';
import { scanComplexStats, scanQuantizedStats, logHologramOutput } from '../util/hologramDiagnostics.js';
import { OP2D_HOLOGRAM_DEBUG } from '../../debug.js';
import { getSignalTextureRegion } from '../../gpuRuntime/readSignalRegion.js';
import { ContextResourceCache } from '../../gpuRuntime/ContextResourceCache.js';

const directPrograms = new ContextResourceCache();

// Both array consumers borrow the selected complex samples. Diffusion carries
// a scalar residual; only the quantized heights and columns need writing.
function quantizeEncoderInput(real, imag, errorDiffusion) {
  const Channel = errorDiffusion ? Uint8Array : Float64Array;
  const mag = new Channel(real.length);
  const phase = new Channel(real.length);
  let maxMag = 0;
  for (let i = 0; i < real.length; i++) {
    const re = real[i];
    const im = imag?.[i] ?? 0;
    const magnitude = hologramMagnitude(re, im);
    if (magnitude > maxMag) maxMag = magnitude;
    if (!errorDiffusion) {
      mag[i] = magnitude;
      phase[i] = hologramPhase(re, im);
    }
  }
  if (maxMag > 0) quantizeMagPhase(real, imag, mag, phase, maxMag, errorDiffusion);
  return { mag, phase, maxMag };
}

function glErrorName(gl, err) {
  if (!err || err === gl.NO_ERROR) return 'none';
  const names = {
    [gl.INVALID_ENUM]: 'INVALID_ENUM',
    [gl.INVALID_VALUE]: 'INVALID_VALUE',
    [gl.INVALID_OPERATION]: 'INVALID_OPERATION',
    [gl.INVALID_FRAMEBUFFER_OPERATION]: 'INVALID_FRAMEBUFFER_OPERATION',
    [gl.OUT_OF_MEMORY]: 'OUT_OF_MEMORY',
    [gl.CONTEXT_LOST_WEBGL]: 'CONTEXT_LOST_WEBGL',
  };
  return names[err] || `0x${err.toString(16)}`;
}

export class HologramEncoder2DOp {
  constructor(params = {}) {
    this.params = hologramParameters(params, false);
  }

  /**
   * Compute the output dimensions — 8× expansion in each dimension.
   */
  static getOutputDimensions(params, dimX, dimY) {
    const sizing = getHologramSizing(params, dimX, dimY);
    return { dimX: sizing.outputDimX, dimY: sizing.outputDimY };
  }

  // ─── GPU shader programs ────────────────────────────────────────────

  _getDirectProgram(acc) {
    if (!directPrograms.get(acc.gl)) {
      directPrograms.set(acc.gl, acc.createProgram(VS_QUAD_PASSTHROUGH, FS_HOLOGRAM_DIRECT));
    }
    return directPrograms.get(acc.gl);
  }

  // ─── GPU execute (called by executeUnary2D in index.js) ─────────────

  execute(inputAcc, outputAcc) {
    if (!inputAcc || !outputAcc || !inputAcc.gl || inputAcc.gl !== outputAcc.gl ||
        inputAcc.contextLost || outputAcc.contextLost || inputAcc.accumTexture === outputAcc.accumTexture) {
      return false;
    }

    if (!inputAcc.accumTexture || outputAcc.isSupported === false || outputAcc.gl.isContextLost?.()) return false;

    const sourceDimX = inputAcc.dimX || inputAcc.width;
    const sourceDimY = inputAcc.dimY || inputAcc.height;
    const sourceTexWidth = inputAcc.width;
    const sourceTexHeight = inputAcc.height;
    const sizing = getHologramSizing(this.params, sourceDimX, sourceDimY);
    const { inputDimX, inputDimY, outputDimX: outDimX, outputDimY: outDimY } = sizing;
    if (outputAcc.dimX !== outDimX || outputAcc.dimY !== outDimY) return false;

    if (OP2D_HOLOGRAM_DEBUG) {
      console.log(
        `[Op2D Hologram] encoder execute path=${this.params.errorDiffusion ? 'error-diffusion' : (sizing.resized ? 'resized-prequantized' : 'direct-gpu')} ` +
        `maxOutput=${sizing.maxOutputSize} resized=${sizing.resized ? 1 : 0} ` +
        `source=${sourceDimX}x${sourceDimY} effective=${inputDimX}x${inputDimY} output=${outDimX}x${outDimY} ` +
        `tex=${sourceTexWidth}x${sourceTexHeight} outputAcc=${outputAcc.width}x${outputAcc.height} ` +
        `zeroCentered=${inputAcc.zeroCentered ? 1 : 0} errDiff=${this.params.errorDiffusion ? 1 : 0} wider=${this.params.widerApertures ? 1 : 0}`
      );
    }

    const grid = readHologramGrid(inputAcc, sizing, false);
    if (!grid) return false;
    if (this.params.errorDiffusion || sizing.resized) return this._executePrequantized(grid, outputAcc);
    return this._executeDirect(inputAcc, outputAcc, grid);
  }

  // Direct GPU path. Only the scale and maximum come from the CPU.
  _executeDirect(inputAcc, outputAcc, grid) {
    const { real: maxReal, imag: maxImag } = grid;
    const gl = outputAcc.gl;
    let maxMag = 0;
    let magnitudeScale = 0;
    for (let i = 0; i < maxReal.length; i++) {
      const real = maxReal[i] || 0;
      const imag = maxImag?.[i] || 0;
      const m = Math.hypot(real, imag);
      magnitudeScale = Math.max(magnitudeScale, Math.abs(real), Math.abs(imag));
      if (m > maxMag) maxMag = m;
    }

    if (maxMag === 0) {
      // Zero-energy signal — clear output
      gl.bindFramebuffer(gl.FRAMEBUFFER, outputAcc.fbo);
      gl.viewport(0, 0, outputAcc.width, outputAcc.height);
      gl.colorMask(true, true, true, true);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      outputAcc.dataVersion++;
      return true;
    }

    const prog = this._getDirectProgram(outputAcc);
    if (!prog) return false;

    gl.bindFramebuffer(gl.FRAMEBUFFER, outputAcc.fbo);
    gl.viewport(0, 0, outputAcc.width, outputAcc.height);
    gl.disable(gl.BLEND);
    gl.colorMask(true, true, true, true);
    gl.useProgram(prog.handle);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, inputAcc.accumTexture);
    gl.uniform1i(prog.locs.u_source, 0);
    const sourceRegion = getSignalTextureRegion(inputAcc);
    gl.uniform2i(prog.locs.u_inputOrigin, sourceRegion.x, sourceRegion.y);

    gl.uniform1f(prog.locs.u_outputDimX, outputAcc.dimX);
    gl.uniform1f(prog.locs.u_outputDimY, outputAcc.dimY);
    gl.uniform1f(prog.locs.u_outputWidth, outputAcc.width);
    gl.uniform1f(prog.locs.u_outputHeight, outputAcc.height);
    const region = getSignalTextureRegion(outputAcc);
    gl.uniform2f(prog.locs.u_outputOffset, region.x, region.y);
    gl.uniform1f(prog.locs.u_maxMag, maxMag / magnitudeScale);
    gl.uniform1f(prog.locs.u_magnitudeScale, magnitudeScale);
    gl.uniform1i(prog.locs.u_widerApertures, this.params.widerApertures ? 1 : 0);

    outputAcc.drawQuad(prog);
    outputAcc.dataVersion++;
    if (OP2D_HOLOGRAM_DEBUG) {
      const drawErr = gl.getError();
      console.log(
        `[Op2D Hologram] encoder direct draw maxMag=${maxMag} glError=${glErrorName(gl, drawErr)} outputVersion=${outputAcc.dataVersion}`
      );
      logHologramOutput(outputAcc, 'encoder direct');
    }
    return true;
  }

  _executePrequantized(grid, outputAcc) {
    const { errorDiffusion, widerApertures } = this.params;
    const variants = hologramCellVariants(grid);
    let cells = variants.get(errorDiffusion);
    if (!cells) {
      const { mag, phase, maxMag } = quantizeEncoderInput(grid.real, grid.imag, errorDiffusion);
      if (OP2D_HOLOGRAM_DEBUG) {
        console.log('[Op2D Hologram] encoder quantized', { maxMag, ...scanQuantizedStats(mag, phase) });
      }
      cells = packHologramCells(mag, phase);
      variants.set(errorDiffusion, cells);
    }
    return drawHologramCells(outputAcc, cells, widerApertures, 'encoder prequant');
  }

  // DANGEROUS ALTERNATIVE CODEPATH: segmentExecutor keeps an adjacent CPU/WASM
  // operation chain in arrays to avoid unnecessary GPU upload/readback. This
  // uses the shared quantizer and cell LUT; the direct GPU implementation is
  // compared against it and an independent oracle. Remove this entry point if
  // the segment planner no longer assigns this operation to CPU segments.

  executeOpenCV(realIn, imagIn, rows, cols) {
    const sizing = getHologramSizing(this.params, cols, rows);
    const inputDimX = sizing.inputDimX;
    const inputDimY = sizing.inputDimY;
    const resized = resizeComplexByMaxMagnitude(realIn, imagIn, cols, rows, inputDimX, inputDimY);
    const N = inputDimX * inputDimY;
    const { errorDiffusion, widerApertures } = this.params;
    if (OP2D_HOLOGRAM_DEBUG) {
      const sourceStats = scanComplexStats(realIn, imagIn, rows * cols);
      const resizedStats = scanComplexStats(resized.real, resized.imag, N);
      console.log(
        `[Op2D Hologram] encoder opencv source=${cols}x${rows} effective=${inputDimX}x${inputDimY} output=${sizing.outputDimX}x${sizing.outputDimY} ` +
        `maxOutput=${sizing.maxOutputSize} resized=${sizing.resized ? 1 : 0} ` +
        `sourceNonzero=${sourceStats.nonzero}/${sourceStats.n} resizedNonzero=${resizedStats.nonzero}/${resizedStats.n} ` +
        `resizedMagMax=${resizedStats.magMax} errDiff=${errorDiffusion ? 1 : 0} wider=${widerApertures ? 1 : 0}`
      );
    }

    const { mag, phase, maxMag } = quantizeEncoderInput(resized.real, resized.imag, errorDiffusion);
    const real = new Float64Array(sizing.outputDimX * sizing.outputDimY);
    if (maxMag > 0) buildHologramFast(mag, phase, inputDimX, inputDimY, widerApertures, real);
    return { real, imag: new Float64Array(real.length) };
  }

  getParams() { return { ...this.params }; }

  setParams(params) {
    this.params = hologramParameters({ ...this.params, ...params }, false);
  }

  static getOutputRange() {
    return { minVal: 0, maxVal: 1, isRealOnly: true };
  }

  static getOutputIsRealOnly() {
    return true;
  }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'hologramEncoder',
      name: 'Hologram Encoder',
      symbol: 'Holo',
      description: 'Encodes complex samples into 8×8 binary cells, with expanded dimensions limited by Max Output.',
      category: 'Transforms',
      mathDefinition: 'H_{d,w}\\!\\left[R_L(f)\\right]',
      parameters: [
        {
          name: 'maxOutputSize',
          displayName: 'Max Output',
          type: 'select',
          options: HOLOGRAM_MAX_OUTPUT_OPTIONS.map(size => ({ value: size, label: `${size}` })),
          default: DEFAULT_HOLOGRAM_MAX_OUTPUT_SIZE,
          description: 'Caps the expanded output side; larger inputs are resized before 8x cell encoding',
        },
        { name: 'errorDiffusion', displayName: 'Error Diffusion', type: 'boolean', default: false, description: 'Carry complex quantization residuals to the next sample' },
        { name: 'widerApertures', displayName: '3-Pixel-Wide Apertures', type: 'boolean', default: false, description: 'Use 3-column-wide apertures for brighter output' },
      ],
    };
  }
}
