/**
 * FourF2DOp - 4f optical processor: image = F{ F{object} * P }.
 *
 * A centered Fourier-plane filter P is applied between the two transforms. The
 * filter is built from parameters: 'none' (ideal, point-reflected image),
 * 'lowpass' (disk), or 'highpass' (1 - disk).
 *
 * Output is complex. The array bridge uses shared FFT kernels, with KissFFT
 * WASM in the initialized app (despite the historical opencv domain label).
 *
 * Chirplet Handbook, optics article: four-f.md
 */

import { fourFParameterError } from '../../signals/optics2d/fourFDefinition.js';
import { fourFDiskImage, pointReflect, pupilCoversGrid, supportedOpticalField } from '../../signals/optics2d/fourFSystem.js';
import { fftOutputOrigin2D } from '../../signals/coordinateOrder2D.js';

export class FourF2DOp {
  static reusesSpatialInput = true;

  constructor(params = {}) {
    const error = fourFParameterError(params);
    if (error) throw new RangeError(error);
    this.params = {
      filterType: params.filterType ?? 'none',
      filterRadius: params.filterRadius ?? 8,
    };
  }

  executeOpenCV(realIn, imagIn, rows, cols, { zeroCentered = true, yAxisMode, forUpload, workspace } = {}) {
    if (!supportedOpticalField(realIn, imagIn, rows, cols)) {
      throw new RangeError('4f filtering requires finite complex samples matching the image grid');
    }
    const Output = forUpload ? Float32Array : Float64Array;
    const origin = fftOutputOrigin2D(cols, rows, zeroCentered, yAxisMode);
    const { filterType, filterRadius } = this.params;
    const highpass = filterType === 'highpass';
    if (filterType === 'none' || pupilCoversGrid(rows, cols, filterRadius)) {
      if (highpass) return { real: new Output(rows * cols), imag: new Output(rows * cols) };
      return {
        real: pointReflect(realIn, rows, cols, origin, Output),
        imag: pointReflect(imagIn, rows, cols, origin, Output),
      };
    }
    return fourFDiskImage(realIn, imagIn, rows, cols, filterRadius, highpass, origin, Output, workspace);
  }

  getParams() {
    return { ...this.params };
  }

  static getParameterError(params) { return fourFParameterError(params); }

  setParams(params) {
    const error = fourFParameterError({ ...this.params, ...params });
    if (error) throw new RangeError(error);
    if (params.filterType !== undefined) this.params.filterType = params.filterType;
    if (params.filterRadius !== undefined) this.params.filterRadius = params.filterRadius;
  }

  static getOutputIsRealOnly(input) { return input?.isRealOnly === true; }
  static getOutputIsImagOnly(input) { return input?.isImagOnly === true; }

  static getDomain() {
    return 'opencv';
  }

  static getMetadata() {
    return {
      id: 'four-f',
      name: '4f Spatial Filtering',
      symbol: '4f',
      description: 'Two-lens 4f processor with a Fourier-plane filter mask',
      category: 'Optics',
      docKey: 'four-f',
      mathDefinition: 'U_{\\text{out}} = \\frac{1}{N}\\mathcal{F}\\{ \\mathcal{F}\\{U_{\\text{in}}\\} \\cdot M \\}',
      parameters: [
        {
          name: 'filterType',
          displayName: 'Filter',
          type: 'select',
          default: 'none',
          options: ['none', 'lowpass', 'highpass'],
          description: 'Fourier-plane mask',
        },
        {
          name: 'filterRadius',
          displayName: 'Filter Radius (bins)',
          visibleWhen: ({ filterType }) => filterType === 'lowpass' || filterType === 'highpass',
          type: 'number',
          default: 8,
          step: 1,
          min: 0,
          description: 'Lowpass includes the edge of the disk. Highpass passes only bins outside it.',
        },
      ],
    };
  }
}
