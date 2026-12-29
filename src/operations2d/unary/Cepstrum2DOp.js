import { waitForOpenCV } from '../pendingOpenCV.js';
import { cepstrumParameters, cepstrumLessonDefinition, CEPSTRUM_LOG_FLOOR } from '../../signals/operations/cepstrumDefinition.js';
import { logComplexMagnitude } from '../../signals/logComplexMagnitude.js';
import { complexPhase } from '../../signals/complexRepresentations.js';
/**
 * Cepstrum2DOp - 2D cepstrum on GPU with the existing OpenCV FFT route
 *
 * Log-magnitude cepstrum: IFFT(log|FFT(f)|), real for pure-channel inputs.
 * Complex mode unwraps x then y and removes the circular-delay phase plane.
 */

import {
  initOpenCVFFT,
  isOpenCVFFTAvailable,
  fft2D,
  ifft2D,
  NORMALIZE_NONE,
  NORMALIZE_N,
} from '../../opencv/fft2d.js';
import { readFftInputCornerOrder, writeFftOutputCornerOrder } from '../util/FftFramebufferBoundary2D.js';
import { alignCepstrumEcho, cepstrumTaps, clearCepstrumNulls, unwrapCepstrumPhase, writeImpulseCepstrum } from '../../signals/operations/cepstrumPhase.js';
import { cepstrum2DGpu } from '../util/gpuFrequencyDomainTransforms2D.js';
import { isGpuFFTSupported } from '../../fft/gpu-fft2d.js';


export class Cepstrum2DOp {
  constructor(params = {}) {
    this.params = cepstrumParameters(params);
  }

  execute(inputAcc, outputAcc, suspendForOpenCV, yAxisMode = 'math') {
    if (!inputAcc?.gl || !outputAcc?.gl || inputAcc.gl !== outputAcc.gl ||
        inputAcc.contextLost || outputAcc.contextLost || inputAcc.accumTexture === outputAcc.accumTexture) return false;

    const dimX = outputAcc.dimX || outputAcc.width;
    const dimY = outputAcc.dimY || outputAcc.height;
    if ((inputAcc.dimX || inputAcc.width) !== dimX || (inputAcc.dimY || inputAcc.height) !== dimY) return false;
    const zeroCentered = outputAcc.zeroCentered ?? true;

    if (isGpuFFTSupported(dimX, dimY)) {
      return cepstrum2DGpu(inputAcc, outputAcc, { zeroCentered, yAxisMode, complex: this.params.complex });
    }

    // DANGEROUS ALTERNATIVE CODEPATH: existing non-power-of-two FFT support.
    // Remove this route when GPU FFT supports these dimensions.
    if (!isOpenCVFFTAvailable()) {
      return waitForOpenCV(initOpenCVFFT(), suspendForOpenCV);
    }

    const N = dimX * dimY;

    const data = readFftInputCornerOrder(inputAcc, yAxisMode);
    if (!data) return false;

    const { real, imag } = data;
    const { real: fftReal, imag: fftImag } = data.output;
    const taps = cepstrumTaps(real, imag);
    if (taps?.second === -1) {
      writeImpulseCepstrum(real, imag, this.params.complex, data.output, 0, taps.first);
      writeFftOutputCornerOrder(outputAcc, fftReal, fftImag, yAxisMode);
      return true;
    }

    const aligned = taps && this.params.complex && alignCepstrumEcho(taps, real, imag, dimX);
    try {
      fft2D(real, imag, fftReal, fftImag, dimY, dimX, {
        zeroCentered: false, normalization: NORMALIZE_NONE,
      });
    } catch (err) {
      console.error('Cepstrum2DOp: FFT failed:', err);
      return false;
    }

    if (taps && !aligned) clearCepstrumNulls(taps, real, imag, data.output, dimX);
    // Replace each coefficient with its logarithm before reusing the input for the inverse.
    for (let i = 0; i < N; i++) {
      const re = fftReal[i], im = fftImag[i];
      fftReal[i] = Math.max(logComplexMagnitude(re, im), CEPSTRUM_LOG_FLOOR);
      fftImag[i] = this.params.complex ? complexPhase(re, im) : 0;
    }
    if (this.params.complex) {
      unwrapCepstrumPhase(fftImag, dimX, dimY, 0, 0, yAxisMode === 'image' ? -1 : 1);
    }

    try {
      ifft2D(fftReal, fftImag, real, imag, dimY, dimX, {
        zeroCentered: false, normalization: NORMALIZE_N,
      });
    } catch (err) {
      console.error('Cepstrum2DOp: IFFT failed:', err);
      return false;
    }

    writeFftOutputCornerOrder(outputAcc, real, imag, yAxisMode);
    return true;
  }

  getParams() { return { ...this.params }; }
  setParams(params) {
    this.params = cepstrumParameters({ ...this.params, ...params });
  }

  static getDomain() { return 'either'; }

  static getOutputIsRealOnly(input, params = {}) {
    return params.complex !== true && (input?.isRealOnly === true || input?.isImagOnly === true);
  }

  static getOutputIsImagOnly() {
    return false;
  }

  static getMetadata() {
    return {
      id: 'cepstrum',
      name: 'Cepstrum',
      symbol: 'Cep(f)',
      description: 'Cepstrum: IFFT of log spectrum',
      category: 'Transforms',
      mathDefinition: cepstrumLessonDefinition(),
      getMathDefinition: cepstrumLessonDefinition,
      complexNote: 'The phase term is zero in magnitude mode. Complex mode unwraps phase and removes circular delay.',
      parameters: [
        { name: 'complex', displayName: 'Complex', type: 'boolean', default: false, description: 'Complex cepstrum (unwraps phase; removes circular delay)' },
      ],
    };
  }
}
