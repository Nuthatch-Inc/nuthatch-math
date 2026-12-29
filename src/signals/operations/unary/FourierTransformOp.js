import { FourierOperation, fourierOperationMetadata } from '../FourierOperation.js';

export class FourierTransformOp extends FourierOperation {
  constructor(params = {}) {
    super(false, params);
  }

  static getMetadata() {
    return fourierOperationMetadata(false, {
      id: 'fft',
      name: 'Fourier Transform',
      symbol: '\\mathcal{F}',
      description: 'Compute the Discrete Fourier Transform (DFT) using the FFT algorithm.',
    });
  }
}
