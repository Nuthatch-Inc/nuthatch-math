import { fourierDefinition } from '../../signals/operations/transformNormalization.js';
import { FourierTransform2DOp } from './FourierTransform2DOp.js';

export class IFFT2DOp extends FourierTransform2DOp {
  constructor(params = {}) {
    super(params, true);
  }

  static getMetadata() {
    return {
      id: 'ifft',
      name: 'Inverse FFT',
      symbol: '\\mathcal{F}^{-1}(f)',
      description: '2D Inverse Fourier Transform (GPU Cooley-Tukey / OpenCV DFT)',
      category: 'Transforms',
      mathDefinition: fourierDefinition(true, 2),
      getMathDefinition: (params = {}) => fourierDefinition(true, 2, params.normalize),
      complexNote: 'Transforms frequency domain to spatial domain',
      parameters: [
        {
          name: 'normalize',
          displayName: 'Normalization',
          type: 'select',
          options: [
            { value: 'none', label: 'None (raw output)' },
            { value: 'n', label: 'Divide by MN' },
            { value: 'root-n', label: 'Divide by √(MN) (unitary)' },
          ],
          default: 'root-n',
          description: 'IFFT output scaling',
        },
      ],
    };
  }
}
