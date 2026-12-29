/**
 * Image2DOp - Coherent or incoherent imaging of an object through a built-in
 * circular pupil. Filter the field with the pupil or the real intensity with
 * its normalized autocorrelation. Both modes return a real image intensity.
 *
 * Chirplet Handbook, optics article: image-2d.md
 */

import { circularImage } from '../../signals/optics2d/circularImaging.js';
import { imagingParameterError } from '../../signals/optics2d/imagingDefinition.js';

export class Image2DOp {
  constructor(params = {}) {
    const error = imagingParameterError(params);
    if (error) throw new RangeError(error);
    this.params = {
      mode: params.mode ?? 'incoherent',
      pupilRadius: params.pupilRadius ?? 6,
    };
  }

  static reusesSpatialInput = true;

  static readsRealInputOnly(params) {
    return (params?.mode ?? 'incoherent') === 'incoherent';
  }

  executeOpenCV(realIn, imagIn, rows, cols, { forUpload = false, workspace } = {}) {
    const real = circularImage(realIn, imagIn, rows, cols, this.params, forUpload ? Float32Array : Float64Array, workspace);
    return forUpload ? { real } : { real, imag: new Float64Array(real.length) };
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    const error = imagingParameterError({ ...this.params, ...params });
    if (error) throw new RangeError(error);
    if (params.mode !== undefined) this.params.mode = params.mode;
    if (params.pupilRadius !== undefined) this.params.pupilRadius = params.pupilRadius;
  }

  static getParameterError(params) { return imagingParameterError(params); }

  static getOutputIsRealOnly() {
    return true;
  }

  static getDomain() {
    return 'opencv';
  }

  static getMetadata() {
    return {
      id: 'image-2d',
      name: 'Coherent / Incoherent Imaging',
      symbol: 'I_g',
      description: 'Image an object through a circular pupil (coherent or incoherent)',
      category: 'Optics',
      docKey: 'image-2d',
      mathDefinition: 'I_g = |h * U_f|^2 \\ (\\text{coh}),\\quad I_g = h_I * I_f \\ (\\text{incoh}),\\quad h_I=|h|^2/\\sum |h|^2',
      complexNote: 'Output is real-only',
      parameters: [
        {
          name: 'mode',
          displayName: 'Mode',
          type: 'select',
          default: 'incoherent',
          options: ['incoherent', 'coherent'],
          description: 'Illumination regime',
        },
        {
          name: 'pupilRadius',
          displayName: 'Pupil Radius (bins)',
          type: 'number',
          default: 6,
          step: 1,
          min: 0,
          description: 'Nonnegative radius in Fourier bins. The boundary is included; zero selects only DC.',
        },
      ],
    };
  }
}
