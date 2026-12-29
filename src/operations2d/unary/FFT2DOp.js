import { fourierDefinition } from '../../signals/operations/transformNormalization.js';
import { FourierTransform2DOp } from './FourierTransform2DOp.js';

export class FFT2DOp extends FourierTransform2DOp {
  constructor(params = {}) {
    super(params, false);
  }

  static getMetadata() {
    return {
      id: 'fft',
      name: 'FFT',
      symbol: '\\mathcal{F}(f)',
      description: '2D Forward Fourier Transform (GPU Cooley-Tukey / OpenCV DFT)',
      shortDescription: 'Forward FFT',
      category: 'Transforms',
      mathDefinition: fourierDefinition(false, 2),
      getMathDefinition: (params = {}) => fourierDefinition(false, 2, params.normalize),
      complexNote: 'Transforms spatial domain to frequency domain',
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
          description: 'FFT output scaling',
        },
      ],
    };
  }
}
