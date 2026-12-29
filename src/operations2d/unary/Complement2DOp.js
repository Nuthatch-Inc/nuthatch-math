import { waitForOpenCV } from '../pendingOpenCV.js';
import { getSignalTextureRegion } from '../../gpuRuntime/readSignalRegion.js';
import { readFftInputCornerOrder, writeFftOutputCornerOrder } from '../util/FftFramebufferBoundary2D.js';

/**
 * 2D unitary FFT wrapper around the shared finite-series inverse kernel.
 * DANGEROUS ALTERNATIVE CODEPATH: existing WASM FFT framebuffer bridge.
 * Unlike GPU-resident transforms this route needs full logical-field readback;
 * it supports non-power-of-two shapes. Kernel math is shared with 1D, and the
 * dimensional FFT/origin boundary is independently audited. Remove this bridge
 * only when a canonical GPU implementation supports the same shape contract.
 */
import { complementOrder, complementSpectrum, COMPLEMENT_DEFINITION, COMPLEMENT_NOTE } from '../../signals/operations/complementDefinition.js';

import {
  initOpenCVFFT,
  isOpenCVFFTAvailable,
  fft2D,
  ifft2D,
  NORMALIZE_ROOT_N,
} from '../../opencv/fft2d.js';


export class Complement2DOp {
  constructor(params = {}) {
    this.params = {
      order: complementOrder(params.order),
    };
  }

  execute(inputAcc, outputAcc, suspendForOpenCV, yAxisMode = 'math') {
    if (!isOpenCVFFTAvailable()) {
      return waitForOpenCV(initOpenCVFFT(), suspendForOpenCV);
    }

    if (!inputAcc?.gl || !outputAcc?.gl || inputAcc.contextLost || outputAcc.contextLost ||
        inputAcc.gl !== outputAcc.gl || inputAcc.accumTexture === outputAcc.accumTexture) return false;

    const dimX = outputAcc.dimX || outputAcc.width;
    const dimY = outputAcc.dimY || outputAcc.height;

    const region = getSignalTextureRegion(inputAcc);
    if (region.width !== dimX || region.height !== dimY) throw new RangeError('Complement preserves input dimensions.');
    const data = readFftInputCornerOrder(inputAcc, yAxisMode);
    if (!data) return false;

    const order = this.params.order;
    // Both transforms finish synchronously. The inverse can reuse the input planes.
    const { real, imag } = data;
    const { real: fftReal, imag: fftImag } = data.output;

    try {
      fft2D(real, imag, fftReal, fftImag, dimY, dimX, {
        zeroCentered: false,
        normalization: NORMALIZE_ROOT_N,
      });
    } catch (err) {
      console.error('Complement2DOp: FFT failed:', err);
      return false;
    }

    if (!complementSpectrum(fftReal, fftImag, order, fftReal, fftImag)) {
      // Preserve the zero-input fast path; an inverse FFT of zero is unnecessary.
      writeFftOutputCornerOrder(outputAcc, fftReal, fftImag, yAxisMode);
      return true;
    }

    try {
      ifft2D(fftReal, fftImag, real, imag, dimY, dimX, {
        zeroCentered: false,
        normalization: NORMALIZE_ROOT_N,
      });
    } catch (err) {
      console.error('Complement2DOp: IFFT failed:', err);
      return false;
    }

    writeFftOutputCornerOrder(outputAcc, real, imag, yAxisMode);
    return true;
  }

  getParams() { return { ...this.params }; }

  setParams(params) {
    if (params.order !== undefined) {
      this.params.order = complementOrder(params.order);
    }
  }

  static getDomain() { return 'opencv'; }

  static getOutputIsRealOnly(input = {}) { return input.isRealOnly === true; }
  static getOutputIsImagOnly() { return false; }

  static getMetadata() {
    return {
      id: 'complement',
      name: 'Complement Filter',
      symbol: 'C(f)',
      description: 'Construct a finite-series approximate inverse-filter kernel from the input spectrum.',
      category: 'Filters',
      mathDefinition: COMPLEMENT_DEFINITION,
      complexNote: COMPLEMENT_NOTE,
      parameters: [
        { name: 'order', displayName: 'Order', type: 'integer', default: 1, min: 1, max: 20, step: 1, description: 'Polynomial order (higher = sharper complement)' },
      ],
    };
  }
}
