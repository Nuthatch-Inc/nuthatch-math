import { FourierOperation, fourierOperationMetadata } from '../FourierOperation.js';

export class InverseFFTOp extends FourierOperation {
  constructor(params = {}) {
    super(true, params);
  }

  static getMetadata() {
    return fourierOperationMetadata(true, {
      id: 'ifft',
      name: 'Inverse FFT',
      symbol: '\\mathcal{F}^{-1}',
      description: 'Compute the Inverse Discrete Fourier Transform. Transforms frequency-domain signals back to time domain.',
    });
  }
}
