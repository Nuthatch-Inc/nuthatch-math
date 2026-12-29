import { waitForOpenCV } from '../pendingOpenCV.js';
import { validateTransformNormalization, hartleyDefinition } from '../../signals/operations/transformNormalization.js';
import { writeHartleyChannel } from '../../signals/transforms/hartley.js';
import { readFftInputCornerOrder, writeFftOutputCornerOrder } from '../util/FftFramebufferBoundary2D.js';

/**
 * Hartley2DOp - 2D Hartley transform on GPU; existing OpenCV route for other sizes
 *
 * CAS (cos + sin) transform applied independently to each complex channel.
 * Self-inverse with unitary normalization. Real inputs remain real.
 */

import {
  initOpenCVFFT,
  isOpenCVFFTAvailable,
  fft2D,
  NORMALIZE_ROOT_N,
  NORMALIZE_N,
  NORMALIZE_NONE,
} from '../../opencv/fft2d.js';
import { hartley2DGpu } from '../util/gpuFrequencyDomainTransforms2D.js';
import { isGpuFFTSupported } from '../../fft/gpu-fft2d.js';


const NORM_MAP = {
  'root-n': NORMALIZE_ROOT_N,
  'n': NORMALIZE_N,
  'none': NORMALIZE_NONE,
};

export class Hartley2DOp {
  constructor(params = {}) {
    this.params = {
      normalization: validateTransformNormalization(params.normalization ?? 'root-n', 2),
    };
  }

  execute(inputAcc, outputAcc, suspendForOpenCV, yAxisMode = 'math') {
    if (!inputAcc || !outputAcc) return false;

    const dimX = outputAcc.dimX || outputAcc.width;
    const dimY = outputAcc.dimY || outputAcc.height;
    const zeroCentered = outputAcc.zeroCentered ?? true;
    const normKey = this.params.normalization;
    const normalization = NORM_MAP[normKey];

    // ── GPU fast path ──
    if (isGpuFFTSupported(dimX, dimY) &&
        inputAcc.gl && inputAcc.gl === outputAcc.gl &&
        !inputAcc.contextLost && !outputAcc.contextLost) {
      const gpuOk = hartley2DGpu(inputAcc, outputAcc, { zeroCentered, yAxisMode, fftNormalize: normKey });
      if (gpuOk) return true;
    }

    // DANGEROUS ALTERNATIVE CODEPATH: existing non-power-of-two FFT support.
    // Remove this route when GPU FFT supports these dimensions.
    if (!isOpenCVFFTAvailable()) {
      return waitForOpenCV(initOpenCVFFT(), suspendForOpenCV);
    }

    const data = readFftInputCornerOrder(inputAcc, yAxisMode);
    if (!data) return false;

    // As on the GPU, transform each populated channel independently.
    // Borrow an unused upload plane for exact zeros, then overwrite it
    // during the usual framebuffer upload after both transforms finish.
    const zeros = data.upload.imag.fill(0);
    const transform = (samples, empty) => {
      if (empty) {
        samples.fill(0);
        return;
      }
      fft2D(samples, zeros, data.output.real, data.output.imag, dimY, dimX, { zeroCentered: false, normalization });
      writeHartleyChannel(data.output, samples, false, dimX);
    };
    try {
      transform(data.real, inputAcc.isImagOnly === true);
      transform(data.imag, inputAcc.isRealOnly === true);
    } catch (err) {
      console.error('Hartley2DOp: FFT failed:', err);
      return false;
    }

    writeFftOutputCornerOrder(outputAcc, data.real, data.imag, yAxisMode);
    return true;
  }

  getParams() { return { ...this.params }; }
  setParams(params) {
    if (params.normalization !== undefined) this.params.normalization = validateTransformNormalization(params.normalization, 2);
  }

  static getDomain() { return 'either'; }

  static getOutputIsRealOnly(input) {
    return input?.isRealOnly === true;
  }

  static getOutputIsImagOnly(input) {
    return input?.isImagOnly === true;
  }

  static getMetadata() {
    return {
      id: 'hartley',
      name: 'Hartley Transform',
      symbol: 'ℋ(f)',
      description: 'Cosine-plus-sine transform; self-inverse with unitary normalization.',
      category: 'Transforms',
      mathDefinition: hartleyDefinition(2),
      getMathDefinition: params => hartleyDefinition(2, params),
      parameters: [
        {
          name: 'normalization',
          displayName: 'Normalization',
          type: 'select',
          options: [
            { value: 'none', label: 'None' },
            { value: 'n', label: 'Divide by N' },
            { value: 'root-n', label: 'Divide by √N (unitary)' },
          ],
          default: 'root-n',
          description: 'N is the total pixel count',
        },
      ],
    };
  }
}
