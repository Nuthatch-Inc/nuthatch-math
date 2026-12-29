/**
 * hologramCellEncode.js - Shared quantization and cell encoding for hologram operations
 *
 * Ported from Java SignalShow: HologramEncoderOp.java and PhaseDetourHologramOp.java
 *
 * Both Hologram Encoder and Phase Detour Hologram use the same:
 * - Magnitude/phase quantization (with optional error diffusion)
 * - 8×8 cell encoding (binary aperture pattern)
 * - Expansion from input dims to 8× output dims
 */

import { hasLargerMagnitude } from '../../math/binaryParts.js';
import { HOLOGRAM_CELL_SIZE, hologramParameters, validateHologramDimensions } from '../../signals/optics2d/hologramDefinition.js';

export function getHologramSizing(params = {}, dimX, dimY) {
  validateHologramDimensions(dimX, dimY);
  const sourceDimX = dimX, sourceDimY = dimY;
  const { maxOutputSize } = hologramParameters(params);
  const maxInputSide = Math.max(1, Math.floor(maxOutputSize / HOLOGRAM_CELL_SIZE));
  const sourceMaxSide = Math.max(sourceDimX, sourceDimY);
  // Multiply integers first. For example, 49 * (32 / 49) rounds below 32
  // and loses a whole 8-pixel cell. These products are at most 2^24 * 128.
  const targetSide = Math.min(maxInputSide, sourceMaxSide);
  const inputDimX = Math.max(1, Math.floor(sourceDimX * targetSide / sourceMaxSide));
  const inputDimY = Math.max(1, Math.floor(sourceDimY * targetSide / sourceMaxSide));

  return {
    sourceDimX,
    sourceDimY,
    inputDimX,
    inputDimY,
    outputDimX: inputDimX * HOLOGRAM_CELL_SIZE,
    outputDimY: inputDimY * HOLOGRAM_CELL_SIZE,
    maxOutputSize,
    resized: inputDimX !== sourceDimX || inputDimY !== sourceDimY,
  };
}

export function resizeComplexByMaxMagnitude(realIn, imagIn, sourceDimX, sourceDimY, targetDimX, targetDimY) {
  validateHologramDimensions(sourceDimX, sourceDimY);
  validateHologramDimensions(targetDimX, targetDimY);
  if (targetDimX > sourceDimX || targetDimY > sourceDimY) throw new RangeError('Hologram resizing only reduces the input grid');
  const n = sourceDimX * sourceDimY;
  if (realIn?.length !== n || (imagIn != null && imagIn.length !== n)) {
    throw new RangeError('Hologram sample buffers must match the input dimensions');
  }
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(realIn[i]) || (imagIn != null && !Number.isFinite(imagIn[i]))) {
      throw new RangeError('Hologram input samples must be finite');
    }
  }
  const sourceX = sourceDimX, sourceY = sourceDimY;
  const targetX = targetDimX, targetY = targetDimY;

  if (sourceX === targetX && sourceY === targetY) {
    return { real: realIn, imag: imagIn };
  }

  const outN = targetX * targetY;
  const real = new Float64Array(outN);
  const imag = imagIn ? new Float64Array(outN) : null;

  for (let y = 0; y < targetY; y++) {
    const sy0 = Math.floor(y * sourceY / targetY);
    const sy1 = Math.max(sy0 + 1, Math.ceil((y + 1) * sourceY / targetY));
    const dstRow = y * targetX;
    for (let x = 0; x < targetX; x++) {
      const sx0 = Math.floor(x * sourceX / targetX);
      const sx1 = Math.max(sx0 + 1, Math.ceil((x + 1) * sourceX / targetX));
      const dstIdx = dstRow + x;

      // A rounded norm can hide a winning quadrature component and
      // put the aperture in a different column. Keep the first on a true tie.
      const first = sy0 * sourceX + sx0;
      let bestReal = realIn[first];
      let bestImag = imagIn?.[first] ?? 0;
      for (let sy = sy0; sy < sy1 && sy < sourceY; sy++) {
        const srcRow = sy * sourceX;
        for (let sx = sy === sy0 ? sx0 + 1 : sx0; sx < sx1 && sx < sourceX; sx++) {
          const srcIdx = srcRow + sx;
          const srcReal = realIn[srcIdx];
          const srcImag = imagIn?.[srcIdx] ?? 0;
          const stronger = srcImag === 0 && bestImag === 0
            ? Math.abs(srcReal) > Math.abs(bestReal)
            : hasLargerMagnitude(srcReal, srcImag, bestReal, bestImag);
          if (stronger) {
            bestReal = srcReal;
            bestImag = srcImag;
          }
        }
      }

      real[dstIdx] = bestReal;
      if (imag) imag[dstIdx] = bestImag;
    }
  }

  return { real, imag };
}

/** Principal argument in [-π, π), without an amplitude-dependent dead zone. */
export function hologramPhase(real, imag) {
  if (real === 0 && imag === 0) return 0;
  const phase = Math.atan2(imag, real);
  return phase === Math.PI ? -Math.PI : phase;
}

/** Hypot preserves relative amplitudes without squaring overflow/underflow. */
export const hologramMagnitude = Math.hypot;

/**
 * Quantize in place to nine heights (0…8) and eight periodic columns (0…7).
 * The column has a global π offset: the cell's horizontal -1 Fourier order
 * encodes the quantized complex value times a constant negative real factor.
 *
 * Error diffusion is a sequential, row-major complex error feedback. Work in
 * units of maxMag to avoid overflowing the residual for large input amplitudes.
 * Subtract the actual clamped, quantized complex value, including phase error.
 * DANGEROUS ALTERNATIVE CODEPATH: the direct GPU shader repeats non-diffused
 * quantization to avoid expanding 64× as many samples on the CPU. Keep its
 * eight-column phase spacing and rounding in parity with this definition.
 */
export function quantizeMagPhase(real, imag, mag, phase, maxMag, errorDiffusion) {
  if (maxMag === 0) {
    mag.fill(0);
    phase.fill(4);
    return;
  }
  if (!(maxMag > 0) || !Number.isFinite(maxMag)) {
    throw new RangeError('Hologram peak magnitude must be finite and nonnegative');
  }
  let residualReal = 0;
  let residualImag = 0;
  for (let i = 0; i < mag.length; i++) {
    const targetReal = errorDiffusion ? real[i] / maxMag + residualReal : 0;
    const targetImag = errorDiffusion ? (imag?.[i] ?? 0) / maxMag + residualImag : 0;
    const magnitude = errorDiffusion ? Math.hypot(targetReal, targetImag) : mag[i] / maxMag;
    const angle = errorDiffusion ? hologramPhase(targetReal, targetImag) : phase[i];
    const phaseIndex = Math.round(angle * (8 / (2 * Math.PI)));
    const height = Math.max(0, Math.min(8, Math.round(magnitude * 8)));
    mag[i] = height;
    phase[i] = ((phaseIndex + 4) % 8 + 8) % 8;
    if (errorDiffusion) {
      const quantizedAngle = phaseIndex * (2 * Math.PI / 8);
      residualReal = targetReal - (height / 8) * Math.cos(quantizedAngle);
      residualImag = targetImag - (height / 8) * Math.sin(quantizedAngle);
    }
  }
}

/**
 * Encode a single quantized (magnitude, phase) pair into an 8×8 binary cell.
 * Matches the encode() method from Java HologramEncoderOp.
 *
 * Phase selects column position (0-7).
 * Magnitude fills the highest m framebuffer rows (0-8), at the top of
 * the cell in the displayed plate and the exported PNG.
 * Wider apertures fills adjacent columns as well.
 *
 * @param {number} magnitude - Quantized magnitude (0-8)
 * @param {number} phase - Quantized phase (0-7, column index)
 * @param {boolean} widerApertures - Fill adjacent columns
 * @returns {Uint8Array} Flat 64-element array (row-major 8×8)
 */
export function encodeCell(magnitude, phase, widerApertures) {
  magnitude = Math.max(0, Math.min(8, Math.trunc(magnitude)));
  phase = ((Math.trunc(phase) % 8) + 8) % 8;
  const cell = new Uint8Array(64);
  const phaseLeft = (phase + 1) % 8;
  const phaseRight = (phase + 7) % 8;

  for (let y = (8 - magnitude); y < 8; y++) {
    cell[y * 8 + phase] = 1;
    if (widerApertures) {
      cell[y * 8 + phaseLeft] = 1;
      cell[y * 8 + phaseRight] = 1;
    }
  }

  return cell;
}

// ─── Cell expansion ─────────────────────────────────────────────────

/**
 * Pre-computed lookup table of all 72 possible 8×8 cells (9 mag × 8 phase).
 * Avoids per-pixel cell allocations.
 *
 * Layout: cellLUT[widerApertures ? 1 : 0][magnitude * 8 + phase] = Uint8Array(64)
 */
const cellLUT = [null, null];

function getCellLUT(widerApertures) {
  const index = widerApertures ? 1 : 0;
  if (!cellLUT[index]) {
    const lut = new Array(9 * 8);
    for (let m = 0; m <= 8; m++) {
      for (let p = 0; p < 8; p++) {
        lut[m * 8 + p] = encodeCell(m, p, widerApertures);
      }
    }
    cellLUT[index] = lut;
  }
  return cellLUT[index];
}

/**
 * Uses the pre-computed cell lookup table and writes
 * directly into the output array. Eliminates 65K+ Uint8Array allocations
 * and reduces GC pressure.
 *
 *
 * @param {Float64Array} mag - Quantized magnitude array (values 0-8)
 * @param {Float64Array} phase - Quantized phase array (values 0-7)
 * @param {number} dimX - Input width
 * @param {number} dimY - Input height
 * @param {boolean} widerApertures - Fill adjacent columns in cell encoding
 * @param {Float32Array|Float64Array} [destination] - Optional output owned by the caller
 * @returns {Float32Array|Float64Array} Expanded binary hologram
 */
export function buildHologramFast(mag, phase, dimX, dimY, widerApertures, destination = null) {
  const largeX = dimX * 8;
  const lut = getCellLUT(widerApertures);
  // GPU uploads default to Float32. Array operations can write their Float64 result directly.
  const length = largeX * dimY * 8;
  if (destination && (destination.length !== length ||
      !(destination instanceof Float32Array || destination instanceof Float64Array))) {
    throw new RangeError('Hologram destination must be a correctly sized Float32Array or Float64Array');
  }
  const hologram = destination ?? new Float32Array(length);

  for (let y = 0; y < dimY; y++) {
    const yBase = y * 8 * largeX;
    const rowOffset = y * dimX;
    for (let x = 0; x < dimX; x++) {
      const idx = rowOffset + x;
      const m = Math.max(0, Math.min(8, Math.trunc(mag[idx])));
      const p = ((Math.trunc(phase[idx]) % 8) + 8) % 8;
      const cell = lut[m * 8 + p];
      const xBase = x * 8;

      // Copy 8×8 cell — unrolled inner loop for the 8 columns
      for (let yi = 0; yi < 8; yi++) {
        const outRow = yBase + yi * largeX + xBase;
        const cellRow = yi * 8;
        hologram[outRow]     = cell[cellRow];
        hologram[outRow + 1] = cell[cellRow + 1];
        hologram[outRow + 2] = cell[cellRow + 2];
        hologram[outRow + 3] = cell[cellRow + 3];
        hologram[outRow + 4] = cell[cellRow + 4];
        hologram[outRow + 5] = cell[cellRow + 5];
        hologram[outRow + 6] = cell[cellRow + 6];
        hologram[outRow + 7] = cell[cellRow + 7];
      }
    }
  }

  return hologram;
}
