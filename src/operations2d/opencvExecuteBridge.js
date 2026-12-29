/**
 * opencvExecuteBridge.js - adapt CPU `executeOpenCV` ops to the GPU-accumulator
 * `execute(inputAcc, outputAcc)` calling convention.
 *
 * The 2D operation dispatcher (executeUnary2D / executeBinary2D) drives the live
 * single-op render via `op.execute(inputAcc, outputAcc)`. CPU-only ops that
 * implement `executeOpenCV(real, imag, rows, cols)` (e.g. the optics operations)
 * but not `execute()` would otherwise no-op and pass the input through unchanged.
 *
 * These helpers read the input accumulator, run executeOpenCV, and write the
 * result back, mirroring the readback/writeback pattern used by the built-in
 * OpenCV-domain ops (e.g. Integral2DOp). GPU-order readback is paired with
 * addFull2DGpuOrder writeback so the round-trip stays in a consistent layout.
 */

import { getSignalTextureRegion, readSignalRegion, readRealInput, readComplexInput } from '../gpuRuntime/readSignalRegion.js';
import { readSpatialGrid2D } from '../signals/spatialGrid2D.js';

function readAccumulator(acc, RealChannelArray, realUpload) {
  if (realUpload && RealChannelArray === Float32Array) {
    if (!acc?.gl || acc.contextLost || acc.isSupported === false || acc.gl.isContextLost?.()) return null;
    return { real: realUpload };
  }
  if (RealChannelArray) return readRealInput(acc, RealChannelArray);
  if (!acc?.gl || acc.contextLost) return null;
  return readSignalRegion(acc);
}

// Only operations that leave both source planes untouched may opt in.
// RGBA32F has exactly the same precision as these private arrays.
function readSpatialInput(acc, cached) {
  if (acc.isSupported === false || acc.gl.isContextLost?.()) return null;
  const { accumTexture: texture, dataVersion: version, _contextGeneration: generation } = acc;
  if (cached.data && cached.texture === texture && cached.version === version && cached.generation === generation) {
    return cached.data;
  }
  // The executor has already matched dimensions, placement and indexing.
  const data = readComplexInput(acc);
  Object.assign(cached, { texture, version, generation, data });
  return data;
}

function writeAccumulator(acc, real, imag, metadata) {
  if (!acc?.gl || acc.isSupported === false || acc.contextLost) return false;
  const region = getSignalTextureRegion(acc);
  const size = region.width * region.height;
  if (real?.length !== size || (imag && imag.length !== size)) {
    console.error('OpenCV output arrays must match their logical dimensions.');
    return false;
  }
  const realUpload = real instanceof Float32Array ? real : new Float32Array(real);
  const imagUpload = !imag ? null : imag instanceof Float32Array ? imag : new Float32Array(imag);
  acc.clear();
  acc.addFull2DGpuOrder(realUpload, 'real', region);
  if (imagUpload) acc.addFull2DGpuOrder(imagUpload, 'imag', region);
  if (acc.contextLost || acc.gl.isContextLost?.()) return false;
  acc.dataVersion++;
  // These are the exact logical rows and Float32 values supplied to the
  // texture. Only the current synchronous dispatch may consume them.
  if (metadata) metadata.computedSamples = { real: realUpload, imag: imagUpload };
  return true;
}

/**
 * Bridge a unary executeOpenCV op into the execute(inputAcc, outputAcc) contract.
 * @returns {boolean} true on success.
 */
export function runUnaryOpenCV(op, inputAcc, outputAcc, yAxisMode, metadata) {
  if (!inputAcc || !outputAcc || !inputAcc.gl || inputAcc.contextLost) return false;
  // The result can swap axes. The array method receives the source shape
  // just as it does in a chain of consecutive OpenCV operations.
  const dimX = inputAcc.dimX || inputAcc.width;
  const dimY = inputAcc.dimY || inputAcc.height;
  const settings = {
    zeroCentered: inputAcc.zeroCentered, spatialGrid: inputAcc.spatialGrid, yAxisMode, forUpload: true,
    isRealOnly: inputAcc.isRealOnly === true, isImagOnly: inputAcc.isImagOnly === true,
  };
  if (typeof op.executeRealOpenCV === 'function') {
    const input = readRealInput(inputAcc);
    if (!input) return false;
    return writeAccumulator(outputAcc, op.executeRealOpenCV(input.real, dimY, dimX, settings), null, metadata);
  }
  const data = metadata?.spatialInput
    ? readSpatialInput(inputAcc, metadata.spatialInput)
    : readAccumulator(inputAcc, op.constructor?.readsRealInputOnly?.(op.params) ? Float64Array : null);
  if (!data) return false;
  const result = op.executeOpenCV(data.real, data.imag, dimY, dimX, settings);
  return writeOpenCVResult(outputAcc, result, metadata);
}

export function writeOpenCVResult(outputAcc, result, metadata) {
  if (!result || !result.real) return false;
  const grid = readSpatialGrid2D(result.spatialGrid);
  if (!writeAccumulator(outputAcc, result.real, result.imag, metadata)) return false;
  outputAcc.spatialGrid = grid;
  if (metadata && result.phaseTrace) metadata.phaseTrace = result.phaseTrace;
  if (metadata && result.radialProfile) metadata.radialProfile = result.radialProfile;
  if (metadata && result.psfMetrics) metadata.psfMetrics = result.psfMetrics;
  return true;
}

/**
 * Bridge a binary executeOpenCV op into the execute(accA, accB, outputAcc) contract.
 * @returns {boolean} true on success.
 */
export function runBinaryOpenCV(op, inputAccA, inputAccB, outputAcc, resultMetadata, realUploadA, realUploadB) {
  if (!inputAccA || !inputAccB || !outputAcc || !inputAccA.gl || inputAccA.contextLost) return false;
  const dimX = outputAcc.dimX || outputAcc.width;
  const dimY = outputAcc.dimY || outputAcc.height;
  // The real projection of an already-staged RGBA32F operand is exact in Float32.
  // Operations with a real-plane API share their calculation with executeOpenCV.
  const RealChannelArray = typeof op.executeRealOpenCV === 'function' ? Float32Array : null;
  const a = readAccumulator(inputAccA, RealChannelArray, realUploadA);
  const b = readAccumulator(inputAccB, RealChannelArray, realUploadB);
  if (!a || !b) return false;
  if (RealChannelArray) {
    const real = op.executeRealOpenCV(a.real, b.real, dimY, dimX, resultMetadata, { forUpload: true });
    // writeAccumulator clears all channels before writing into the pooled texture.
    return writeAccumulator(outputAcc, real, null, resultMetadata);
  }
  const result = op.executeOpenCV(a.real, a.imag, b.real, b.imag, dimY, dimX, resultMetadata);
  if (!result || !result.real) return false;
  return writeAccumulator(outputAcc, result.real, result.imag, resultMetadata);
}
