import { VS_QUAD_PASSTHROUGH } from '../../shaders/common.js';
import { FS_HOLOGRAM_FROM_QUANTIZED } from '../shaders/hologram.js';
import { getSignalTextureRegion, readRealInput, readComplexInput } from '../../gpuRuntime/readSignalRegion.js';
import { ContextResourceCache } from '../../gpuRuntime/ContextResourceCache.js';
import { OP2D_HOLOGRAM_DEBUG } from '../../debug.js';
import { resizeComplexByMaxMagnitude } from './hologramCellEncode.js';
import { logHologramOutput, scanComplexStats } from './hologramDiagnostics.js';

const programs = new ContextResourceCache();

// Accumulators are mutable. Neither the object nor its texture alone
// identifies the current samples.
// Retain only the reduced grid (at most 128 by 128) and its cell bytes.
let lastGrid;
export function disposeHologramGrid() {
  lastGrid = undefined;
}

export function readHologramGrid(acc, sizing, realOnly) {
  if (!acc?.gl || acc.isSupported === false || acc.contextLost || acc.gl.isContextLost?.()) return null;
  const { accumTexture: texture, dataVersion: version, _contextGeneration: generation } = acc;
  const { sourceDimX, sourceDimY, inputDimX: cols, inputDimY: rows } = sizing;
  const centered = acc.zeroCentered;
  const saved = lastGrid?.get(acc);
  if (saved && saved.texture === texture && saved.version === version && saved.generation === generation &&
      saved.sourceDimX === sourceDimX && saved.sourceDimY === sourceDimY &&
      saved.cols === cols && saved.rows === rows && saved.centered === centered &&
      saved.realOnly === realOnly) return saved;

  lastGrid = undefined;
  // Phase Detour chooses the strongest signed real sample. Hologram
  // Encoder chooses by complex magnitude. They may select different pixels.
  const data = realOnly ? readRealInput(acc) : readComplexInput(acc);
  if (!data) return null;
  const { real, imag } = resizeComplexByMaxMagnitude(data.real, data.imag, sourceDimX, sourceDimY, cols, rows);
  if (OP2D_HOLOGRAM_DEBUG) {
    const source = scanComplexStats(data.real, data.imag, sourceDimX * sourceDimY);
    const reduced = scanComplexStats(real, imag, cols * rows);
    console.log('[Op2D Hologram] input', { realOnly, source, reduced });
  }
  const grid = { real, imag, texture, version, generation, sourceDimX, sourceDimY, cols, rows, centered, realOnly };
  if (texture && Number.isFinite(version) && version > 0) {
    lastGrid = new WeakMap([[acc, grid]]);
  }
  return grid;
}

// A deterministic grid has just two quantizations, with and without
// diffusion. Changing row order changes where the first residual goes.
export function hologramCellVariants(grid, screenRows = false) {
  if (grid.screenRows !== screenRows) {
    grid.screenRows = screenRows;
    grid.cellsByDiffusion = new Map();
  }
  return grid.cellsByDiffusion;
}

// Height and phase column are integers in [0,8] and [0,7]. Four bytes
// per cell keep the default unpack alignment even on odd row lengths.
export function packHologramCells(mag, phase) {
  const cells = new Uint8Array(mag.length * 4);
  for (let i = 0; i < mag.length; i++) {
    cells[4 * i] = mag[i];
    cells[4 * i + 1] = phase[i];
  }
  return cells;
}

// Expand each cell directly in the output framebuffer. No full-size mask
// needs to be built, uploaded or retained on the CPU.
export function drawHologramCells(output, cells, widerApertures, label) {
  const { gl, dimX, dimY } = output;
  let program = programs.get(gl);
  if (!program) {
    program = output.createProgram(VS_QUAD_PASSTHROUGH, FS_HOLOGRAM_FROM_QUANTIZED);
    if (!program) return false;
    programs.set(gl, program);
  }
  const texture = gl.createTexture();
  if (!texture) return false;
  try {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8UI, dimX / 8, dimY / 8, 0, gl.RGBA_INTEGER, gl.UNSIGNED_BYTE, cells);

    gl.bindFramebuffer(gl.FRAMEBUFFER, output.fbo);
    gl.viewport(0, 0, output.width, output.height);
    gl.disable(gl.BLEND);
    gl.colorMask(true, true, true, true);
    gl.useProgram(program.handle);
    const { x, y } = getSignalTextureRegion(output);
    gl.uniform1i(program.locs.u_source, 0);
    gl.uniform2i(program.locs.u_outputOffset, x, y);
    gl.uniform1i(program.locs.u_widerApertures, widerApertures ? 1 : 0);
    output.drawQuad(program);
    output.dataVersion++;
    if (OP2D_HOLOGRAM_DEBUG) logHologramOutput(output, label);
    return true;
  } finally {
    gl.deleteTexture(texture);
  }
}
