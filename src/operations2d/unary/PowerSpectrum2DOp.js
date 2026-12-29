import { waitForOpenCV } from '../pendingOpenCV.js';
import { validatePowerSpectrumNormalize, powerSpectrumFormulas } from '../../signals/operations/powerSpectrumDefinition.js';
import { readFftInputCornerOrder, writeFftOutputCornerOrder } from '../util/FftFramebufferBoundary2D.js';

/**
 * PowerSpectrum2DOp - Power spectrum of a 2D signal
 *
 * GPU-first: P = |FFT(f)|² = Re²(F) + Im²(F)
 * Computes FFT then squared magnitude in one operation.
 */

import {
  initOpenCVFFT,
  isOpenCVFFTAvailable,
  fft2D,
  NORMALIZE_ROOT_N,
  NORMALIZE_N,
} from '../../opencv/fft2d.js';
import { powerSpectrum2DGpu } from '../util/gpuFrequencyDomainTransforms2D.js';
import { OP2D_POWER_SPECTRUM_DEBUG } from '../../debug.js';
import { isGpuFFTSupported } from '../../fft/gpu-fft2d.js';

export class PowerSpectrum2DOp {
  constructor(params = {}) {
    this.params = {
      normalize: validatePowerSpectrumNormalize(params.normalize),
    };
  }

  execute(inputAcc, outputAcc, suspendForOpenCV, yAxisMode = 'math') {
    if (!inputAcc || !outputAcc) {
      console.error('PowerSpectrum2DOp: missing accumulator arguments');
      return false;
    }

    const dimX = outputAcc.dimX || outputAcc.width;
    const dimY = outputAcc.dimY || outputAcc.height;
    const zeroCentered = outputAcc.zeroCentered ?? true;

    // DANGEROUS ALTERNATIVE CODEPATH: GPU peer of the existing OpenCV route
    // below. The GPU keeps supported grids resident; OpenCV supports other FFT
    // dimensions. Both use shared FFT kernels and must agree on normalization,
    // squared complex magnitude and origin (power-spectrum-contract-audit.js).
    if (isGpuFFTSupported(dimX, dimY) &&
        inputAcc.gl && inputAcc.gl === outputAcc.gl &&
        !inputAcc.contextLost && !outputAcc.contextLost) {
      const gpuOk = powerSpectrum2DGpu(inputAcc, outputAcc, {
        zeroCentered, yAxisMode, fftNormalize: this.params.normalize ? 'n' : 'root-n',
      });
      if (gpuOk) {
        const outputRangeScale = this.params.normalize ? 1 / (dimX * dimY) : 1;
        outputAcc._op2dRangeScale = outputRangeScale;
        outputAcc._op2dRangeScaleSource = `powerSpectrum:${this.params.normalize ? 'normalize' : 'raw'}`;
        if (OP2D_POWER_SPECTRUM_DEBUG) {
          console.log(
            `[PowerSpectrum2D] execute path=gpu normalize=${this.params.normalize ? 1 : 0} ` +
            `dims=${dimX}x${dimY} scale=${outputRangeScale} ` +
            `dataVersion=${outputAcc.dataVersion} rangeSource=${outputAcc._op2dRangeScaleSource}`
          );
        }
        return true;
      }
    }

    // DANGEROUS ALTERNATIVE CODEPATH: existing non-power-of-two FFT support.
    // Remove this route when the GPU supports the required configurations.
    // Uses the audited fft2D and framebuffer boundary; its separate squared-
    // magnitude loop is checked against the GPU and an independent direct DFT.
    if (!isOpenCVFFTAvailable()) {
      return waitForOpenCV(initOpenCVFFT(), suspendForOpenCV);
    }

    const data = readFftInputCornerOrder(inputAcc, yAxisMode);
    if (!data) {
      console.error('PowerSpectrum2DOp: failed to read input data');
      return false;
    }

    // Normalize before squaring, matching 1D and avoiding intermediate overflow.
    const { real: fftReal, imag: fftImag } = data.output;

    try {
      fft2D(
        data.real, data.imag,
        fftReal, fftImag,
        dimY, dimX,
        { zeroCentered: false, normalization: this.params.normalize ? NORMALIZE_N : NORMALIZE_ROOT_N }
      );
    } catch (err) {
      console.error('PowerSpectrum2DOp: FFT failed:', err);
      return false;
    }

    // Step 2: Squared magnitude
    const N = dimX * dimY;
    const powerOut = data.real, zeroImag = data.imag;
    zeroImag.fill(0); // power spectrum is real-only

    const normFactor = this.params.normalize ? 1.0 / N : 1.0;

    for (let i = 0; i < N; i++) {
      const re = fftReal[i];
      const im = fftImag[i];
      powerOut[i] = re * re + im * im;
    }

    writeFftOutputCornerOrder(outputAcc, powerOut, zeroImag, yAxisMode);
    outputAcc._op2dRangeScale = normFactor;
    outputAcc._op2dRangeScaleSource = `powerSpectrum:opencv:${this.params.normalize ? 'normalize' : 'raw'}`;
    if (OP2D_POWER_SPECTRUM_DEBUG) {
      console.log(
        `[PowerSpectrum2D] execute path=opencv normalize=${this.params.normalize ? 1 : 0} ` +
        `dims=${dimX}x${dimY} scale=${normFactor} dataVersion=${outputAcc.dataVersion}`
      );
    }
    return true;
  }

  getParams() { return { ...this.params }; }

  setParams(params) {
    if (params.normalize !== undefined) this.params.normalize = validatePowerSpectrumNormalize(params.normalize);
  }

  static getOutputIsRealOnly() {
    return true;
  }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'powerSpectrum',
      name: 'Power Spectrum',
      symbol: 'P(f)',
      description: 'Power spectrum: |FFT(f)|² — power distribution across frequencies',
      category: 'Transforms',
      ...powerSpectrumFormulas(2),
      parameters: [
        {
          name: 'normalize',
          displayName: 'Normalize',
          type: 'boolean',
          default: false,
          description: 'Divide each bin’s power by MN, the number of pixels',
        },
      ],
    };
  }
}
