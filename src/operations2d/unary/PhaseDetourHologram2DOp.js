import { waitForOpenCV } from '../pendingOpenCV.js';
import { hologramParameters, HOLOGRAM_MAX_OUTPUT_OPTIONS, DEFAULT_HOLOGRAM_MAX_OUTPUT_SIZE } from '../../signals/optics2d/hologramDefinition.js';
/**
 * PhaseDetourHologram2DOp - Phase detour computer-generated hologram
 *
 * Ported from Java SignalShow: PhaseDetourHologramOp.java
 *
 * Takes a 2D signal, uses the signed real part as object amplitude, optionally
 * assigns random phase, constructs a complex signal from (magnitude, phase),
 * performs a forward FFT, then quantizes and encodes the FFT result
 * into an 8×8 binary aperture hologram.
 *
 * The FFT step is what distinguishes this from the plain Hologram Encoder —
 * the Phase Detour method encodes frequency-domain information, so the
 * selected diffraction order encodes the object up to quantization and resizing.
 *
 * The shared OpenCV FFT runs on the reduced signed amplitude. Quantized
 * heights and columns feed the same GPU cell renderer as Hologram Encoder.
 *
 * Parameters:
 * - randomPhase (boolean): Add a fresh random phase before FFT
 * - errorDiffusion (boolean): Use error diffusion during quantization
 * - widerApertures (boolean): Use 3-pixel-wide apertures
 */

import {
  initOpenCVFFT,
  isOpenCVFFTAvailable,
  fft2D,
} from '../../opencv/fft2d.js';
import {
  hologramPhase,
  hologramMagnitude,
  quantizeMagPhase,
  getHologramSizing,
} from '../util/hologramCellEncode.js';
import { drawHologramCells, hologramCellVariants, packHologramCells, readHologramGrid } from '../util/gpuHologramCells.js';
import { scanComplexStats, scanQuantizedStats } from '../util/hologramDiagnostics.js';
import { OP2D_PHASE_TIMING, OP2D_HOLOGRAM_DEBUG } from '../../debug.js';
import { copyReadbackToScreenRegion } from '../../signals/coordinateOrder2D.js';

const scratch = {
  n: 0,
  complexReal: null,
  complexImag: null,
  fftReal: null,
  fftImag: null,
  mag: null,
  phase: null,
};

// Released with the last operation-app pool; none of these arrays are published.
export function disposePhaseDetourScratch() {
  for (const key of Object.keys(scratch)) scratch[key] = key === 'n' ? 0 : null;
}

function ensureScratch(n) {
  if (scratch.n === n &&
      scratch.complexReal && scratch.complexImag &&
      scratch.fftReal && scratch.fftImag &&
      scratch.mag && scratch.phase) {
    return scratch;
  }

  scratch.n = n;
  scratch.complexReal = new Float64Array(n);
  scratch.complexImag = new Float64Array(n);
  scratch.fftReal = new Float64Array(n);
  scratch.fftImag = new Float64Array(n);
  scratch.mag = new Float64Array(n);
  scratch.phase = new Float64Array(n);
  return scratch;
}

export class PhaseDetourHologram2DOp {
  constructor(params = {}) {
    this.params = hologramParameters(params, true);
  }

  /**
   * Compute the output dimensions — 8× expansion in each dimension.
   */
  static getOutputDimensions(params, dimX, dimY) {
    const sizing = getHologramSizing(params, dimX, dimY);
    return { dimX: sizing.outputDimX, dimY: sizing.outputDimY };
  }

  execute(inputAcc, outputAcc, suspendForOpenCV, yAxisMode = 'math') {
    const opStart = OP2D_PHASE_TIMING ? performance.now() : 0;
    if (!isOpenCVFFTAvailable()) {
      return waitForOpenCV(initOpenCVFFT(), suspendForOpenCV);
    }

    if (!inputAcc?.gl || !outputAcc?.gl || inputAcc.contextLost || outputAcc.contextLost) return false;

    if (outputAcc.isSupported === false || outputAcc.gl.isContextLost?.()) return false;

    const sourceDimX = inputAcc.dimX || inputAcc.width;
    const sourceDimY = inputAcc.dimY || inputAcc.height;
    const sizing = getHologramSizing(this.params, sourceDimX, sourceDimY);
    if (outputAcc.dimX !== sizing.outputDimX || outputAcc.dimY !== sizing.outputDimY) return false;
    const dimX = sizing.inputDimX;
    const dimY = sizing.inputDimY;
    const zeroCentered = inputAcc.zeroCentered ?? true;
    if (OP2D_HOLOGRAM_DEBUG) {
      console.log(
        `[Op2D Hologram] phaseDetour execute maxOutput=${sizing.maxOutputSize} resized=${sizing.resized ? 1 : 0} ` +
        `source=${sourceDimX}x${sourceDimY} effective=${dimX}x${dimY} output=${sizing.outputDimX}x${sizing.outputDimY} ` +
        `tex=${inputAcc.width}x${inputAcc.height} outputAcc=${outputAcc.width}x${outputAcc.height} ` +
        `zeroCentered=${zeroCentered ? 1 : 0} randomPhase=${this.params.randomPhase ? 1 : 0} ` +
        `errDiff=${this.params.errorDiffusion ? 1 : 0} wider=${this.params.widerApertures ? 1 : 0}`
      );
    }

    const object = readHologramGrid(inputAcc, sizing, true);
    if (!object) return false;
    const afterReadback = OP2D_PHASE_TIMING ? performance.now() : 0;
    const { randomPhase, errorDiffusion, widerApertures } = this.params;

    // OpenCV's centered origin is a screen sample. Corner Image starts
    // at the top, while corner Math starts at framebuffer row zero.
    const useScreenRows = zeroCentered || yAxisMode === 'image';
    const variants = randomPhase ? null : hologramCellVariants(object, useScreenRows);
    const saved = variants?.get(errorDiffusion);
    if (saved) return drawHologramCells(outputAcc, saved, widerApertures, 'phaseDetour');

    const N = dimX * dimY;
    const s = ensureScratch(N);
    const inputMagnitude = object.real;
    const image = useScreenRows
      ? copyReadbackToScreenRegion(inputMagnitude, dimX, dimX, dimY, s.mag)
      : inputMagnitude;

    // Build the complex field using a fresh phase for each random sample.
    // Java: FunctionFactory.createMagPhaseFunction2D(magnitude, randomPhase, ...)
    // This creates a function whose real = mag*cos(phase), imag = mag*sin(phase)
    const complexReal = s.complexReal;
    const complexImag = s.complexImag;
    if (randomPhase) {
      for (let i = 0; i < N; i++) {
        const phase = Math.random() * 2.0 * Math.PI;
        complexReal[i] = image[i] * Math.cos(phase);
        complexImag[i] = image[i] * Math.sin(phase);
      }
    } else {
      for (let i = 0; i < N; i++) {
        complexReal[i] = image[i];
        complexImag[i] = 0;
      }
    }
    const afterComplexBuild = OP2D_PHASE_TIMING ? performance.now() : 0;

    // FFT normalization cancels when the cells are divided by maxMag.
    const fftReal = s.fftReal;
    const fftImag = s.fftImag;

    try {
      fft2D(complexReal, complexImag, fftReal, fftImag, dimY, dimX, {
        zeroCentered,
      });
    } catch (err) {
      console.error('PhaseDetourHologram2DOp: FFT failed:', err);
      return false;
    }
    const afterFft = OP2D_PHASE_TIMING ? performance.now() : 0;
    // Cell encoding consumes framebuffer rows, just like Hologram Encoder.
    // A row flip is its own inverse; FFT input scratch is now free to reuse.
    const encodingReal = useScreenRows
      ? copyReadbackToScreenRegion(fftReal, dimX, dimX, dimY, complexReal) : fftReal;
    const encodingImag = useScreenRows
      ? copyReadbackToScreenRegion(fftImag, dimX, dimX, dimY, complexImag) : fftImag;

    const mag = s.mag;
    const phase = s.phase;

    for (let i = 0; i < N; i++) {
      mag[i] = hologramMagnitude(encodingReal[i], encodingImag[i]);
      phase[i] = hologramPhase(encodingReal[i], encodingImag[i]);
    }
    const afterMagPhase = OP2D_PHASE_TIMING ? performance.now() : 0;

    let maxMag = 0;
    for (let i = 0; i < N; i++) {
      if (mag[i] > maxMag) maxMag = mag[i];
    }

    quantizeMagPhase(encodingReal, encodingImag, mag, phase, maxMag, errorDiffusion);
    if (OP2D_HOLOGRAM_DEBUG) {
      const fftStats = scanComplexStats(fftReal, fftImag, N);
      const q = scanQuantizedStats(mag, phase);
      console.log(
        `[Op2D Hologram] phaseDetour fft maxMag=${maxMag} fftNonzero=${fftStats.nonzero}/${fftStats.n} fftMagMax=${fftStats.magMax} ` +
        `qNonzero=${q.nonzeroMag}/${N} qMagMax=${q.magMax} phaseCounts=${q.phaseCounts}`
      );
    }
    const afterQuantize = OP2D_PHASE_TIMING ? performance.now() : 0;

    const cells = packHologramCells(mag, phase);
    variants?.set(errorDiffusion, cells);
    const drawn = drawHologramCells(outputAcc, cells, widerApertures, 'phaseDetour');
    if (OP2D_PHASE_TIMING) {
      const afterWrite = performance.now();
      console.log(
        `[Op2D] phaseDetour timing (${sourceDimX}x${sourceDimY} input, ${dimX}x${dimY} encoded -> ${sizing.outputDimX}x${sizing.outputDimY}): ` +
        `readback ${(afterReadback - opStart).toFixed(1)}ms, ` +
        `buildComplex ${(afterComplexBuild - afterReadback).toFixed(1)}ms, ` +
        `fft ${(afterFft - afterComplexBuild).toFixed(1)}ms, ` +
        `magPhase ${(afterMagPhase - afterFft).toFixed(1)}ms, ` +
        `quantize ${(afterQuantize - afterMagPhase).toFixed(1)}ms, ` +
        `pack and draw ${(afterWrite - afterQuantize).toFixed(1)}ms, ` +
        `total ${(afterWrite - opStart).toFixed(1)}ms`
      );
    }
    return drawn;
  }

  getParams() { return { ...this.params }; }

  setParams(params) {
    this.params = hologramParameters({ ...this.params, ...params }, true);
  }

  static getOutputRange() {
    return { minVal: 0, maxVal: 1, isRealOnly: true };
  }

  static getOutputIsRealOnly() {
    return true;
  }

  static getDomain() { return 'opencv'; }

  static getMetadata() {
    return {
      id: 'phaseDetour',
      name: 'Phase Detour Hologram',
      symbol: 'PDH',
      description: 'Phase detour computer-generated hologram. Uses the real input channel, applies optional random phase, FFTs, then encodes binary cells, with expanded dimensions limited by Max Output.',
      category: 'Transforms',
      mathDefinition: 'H_{d,w}\\!\\left[\\mathcal{F}\\!\\left\\{R_L(\\operatorname{Re}(f))e^{\\imagunit\\phi}\\right\\}\\right]',
      parameters: [
        {
          name: 'maxOutputSize',
          displayName: 'Max Output',
          type: 'select',
          options: HOLOGRAM_MAX_OUTPUT_OPTIONS.map(size => ({ value: size, label: `${size}` })),
          default: DEFAULT_HOLOGRAM_MAX_OUTPUT_SIZE,
          description: 'Caps the expanded output side; larger inputs are resized before FFT and 8x cell encoding',
        },
        { name: 'randomPhase', displayName: 'Random Phase', type: 'boolean', default: false, description: 'Apply a fresh random phase to redistribute Fourier energy' },
        { name: 'errorDiffusion', displayName: 'Error Diffusion', type: 'boolean', default: false, description: 'Carry complex quantization residuals to the next sample' },
        { name: 'widerApertures', displayName: '3-Pixel-Wide Apertures', type: 'boolean', default: false, description: 'Use 3-column-wide apertures for brighter output' },
      ],
    };
  }
}
