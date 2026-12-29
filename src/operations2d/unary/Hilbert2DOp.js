import { waitForOpenCV } from '../pendingOpenCV.js';
import { hilbertLessonDefinition, validateCalculusParameters, calculusParameterError } from '../../signals/operations/calculusDefinition.js';
import { readSignalRegionInto } from '../../gpuRuntime/readSignalRegion.js';
import { getFftBoundaryWorkspace } from '../util/FftBoundaryWorkspace.js';
import { writeFftOutputGpuOrder } from '../util/FftFramebufferBoundary2D.js';

/**
 * Hilbert2DOp - 2D Hilbert transform via OpenCV
 *
 * Frequency-domain phase shift: -i for positive freq, +i for negative.
 * Optionally returns analytic signal: f + i·H{f}
 *
 * Uses a y-first half-plane convention. On self-conjugate y rows, x
 * determines the sign. Only fully self-conjugate bins are zeroed.
 */

import {
  initOpenCVFFT,
  isOpenCVFFTAvailable,
  fft2D,
  ifft2D,
  NORMALIZE_ROOT_N,
} from '../../opencv/fft2d.js';
import { hilbert2DGpu } from '../util/gpuFrequencyDomainTransforms2D.js';
import { isGpuFFTSupported } from '../../fft/gpu-fft2d.js';

// Multipliers commute with translations. Work in the framebuffer's own
// unshifted order for both transforms, including odd and off-center grids.
function hilbertChannel(samples, absent, work, width, height, yAxisMode) {
  if (absent) {
    samples.fill(0);
    return;
  }
  const { real, imag } = work.output;
  const options = { normalization: NORMALIZE_ROOT_N };
  fft2D(samples, imag.fill(0), real, imag, height, width, options);

  // A vertical self-conjugate frequency leaves the horizontal sign in charge.
  const up = yAxisMode === 'image' ? -1 : 1;
  for (let y = 0; y < height; y++) {
    const selfY = y === 0 || 2 * y === height;
    const signY = 2 * y < height ? up : -up;
    for (let x = 0, i = y * width; x < width; x++, i++) {
      if (selfY && (x === 0 || 2 * x === width)) {
        real[i] = imag[i] = 0;
      } else {
        const sign = selfY ? (2 * x < width ? 1 : -1) : signY;
        const re = real[i];
        real[i] = sign * imag[i];
        imag[i] = -sign * re;
      }
    }
  }
  // The inverse of each masked spectrum is real. Discard its imaginary
  // roundoff without involving the other input channel at all.
  ifft2D(real, imag, samples, imag, height, width, options);
}

export class Hilbert2DOp {
  constructor(params = {}) {
    validateCalculusParameters('hilbert', params, 2);
    this.params = {
      analytic: params.analytic ?? false,
    };
  }

  execute(inputAcc, outputAcc, suspendForOpenCV, yAxisMode = 'math') {
    if (!inputAcc?.gl || !outputAcc) return false;

    const dimX = outputAcc.dimX || outputAcc.width;
    const dimY = outputAcc.dimY || outputAcc.height;

    // ── GPU fast path ──
    if (isGpuFFTSupported(dimX, dimY) &&
        inputAcc.gl && inputAcc.gl === outputAcc.gl &&
        !inputAcc.contextLost && !outputAcc.contextLost) {
      const gpuOk = hilbert2DGpu(inputAcc, outputAcc, { yAxisMode, analytic: this.params.analytic });
      if (gpuOk) return true;
    }

    // DANGEROUS ALTERNATIVE CODEPATH: existing non-power-of-two FFT support.
    // The y-first half-plane math is independently compared against GPU and
    // direct DFT references. Remove when the GPU supports these configurations.
    if (!isOpenCVFFTAvailable()) {
      return waitForOpenCV(initOpenCVFFT(), suspendForOpenCV);
    }

    const work = getFftBoundaryWorkspace(inputAcc.gl, dimX * dimY);
    if (!readSignalRegionInto(inputAcc, work)) return false;
    const { real, imag, upload } = work;
    const { analytic } = this.params;
    const realOnly = inputAcc.isRealOnly === true;
    const imagOnly = inputAcc.isImagOnly === true;
    // Preserve the original Float32 field exactly for f+iH(f).
    if (analytic) {
      upload.real.set(real);
      upload.imag.set(imag);
    }
    try {
      hilbertChannel(real, imagOnly, work, dimX, dimY, yAxisMode);
      hilbertChannel(imag, realOnly, work, dimX, dimY, yAxisMode);
    } catch (err) {
      console.error('Hilbert2DOp: FFT failed:', err);
      return false;
    }

    if (analytic) {
      for (let i = 0; i < real.length; i++) {
        const hr = real[i];
        real[i] = upload.real[i] - imag[i];
        imag[i] = upload.imag[i] + hr;
      }
    }
    writeFftOutputGpuOrder(outputAcc, !analytic && imagOnly ? null : real,
      !analytic && realOnly ? null : imag);
    return true;
  }

  getParams() { return { ...this.params }; }
  setParams(params) {
    validateCalculusParameters('hilbert', params, 2);
    if (params.analytic !== undefined) this.params.analytic = params.analytic;
  }

  static getDomain() { return 'either'; }

  static getOutputIsRealOnly(input, params = {}) {
    if (params.analytic) return false;
    return input?.isRealOnly === true;
  }

  static getOutputIsImagOnly(input, params = {}) {
    return !params.analytic && input?.isImagOnly === true;
  }

  static getParameterError(params) { return calculusParameterError('hilbert', params, 2); }

  static getMetadata() {
    return {
      id: 'hilbert',
      name: 'Hilbert Transform',
      symbol: 'Ĥ(f)',
      description: 'Compute the Hilbert transform as a 90° phase shift.',
      category: 'Transforms',
      mathDefinition: hilbertLessonDefinition({}, 2),
      getMathDefinition: params => hilbertLessonDefinition(params, 2),
      parameters: [
        { name: 'analytic', displayName: 'Analytic Signal', type: 'boolean', default: false, description: 'Return the analytic signal.' },
      ],
    };
  }
}
