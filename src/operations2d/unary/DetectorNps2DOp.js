/**
 * DetectorNps2DOp - Noise power spectrum of a noise realization.
 *   NPS(f) = (A_pix / N) |F{ image - mean }|^2
 * Output is real. Shared KissFFT WASM array bridge (historic 'opencv' domain).
 *
 * Chirplet Handbook, optics article: detector-nps.md
 */

import { computeNPSImage } from '../../signals/optics2d/detectorNPS.js';
import { detectorNpsParameterError } from '../../signals/optics2d/detectorNpsDefinition.js';

export class DetectorNps2DOp {
  constructor(params = {}) {
    const error = detectorNpsParameterError(params);
    if (error) throw new RangeError(error);
    this.params = { pixelPitch: params.pixelPitch ?? 1 };
  }

  executeRealOpenCV(realIn, rows, cols, input = {}) {
    return computeNPSImage(realIn, rows, cols, this.params, input.zeroCentered !== false, input.yAxisMode, input.workspace);
  }

  executeOpenCV(realIn, imagIn, rows, cols, input) {
    return { real: this.executeRealOpenCV(realIn, rows, cols, input), imag: new Float64Array(rows * cols) };
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    const error = detectorNpsParameterError({ ...this.params, ...params });
    if (error) throw new RangeError(error);
    if (params.pixelPitch !== undefined) this.params.pixelPitch = params.pixelPitch;
  }

  static getParameterError(params) { return detectorNpsParameterError(params); }

  static getOutputIsRealOnly() {
    return true;
  }

  static getDomain() {
    return 'opencv';
  }

  static getMetadata() {
    return {
      id: 'detector-nps',
      name: 'Detector Noise Power Spectrum',
      symbol: '\\mathrm{NPS}',
      description: 'Mean-subtracted noise power spectrum of a flat-field realization',
      category: 'Optics',
      docKey: 'detector-nps',
      mathDefinition: '\\mathrm{NPS}(f) = \\frac{A_{\\text{pix}}}{N}\\,|\\mathcal{F}\\{ I - \\bar I \\}|^2',
      complexNote: 'Uses the real input channel; output is real-only',
      parameters: [
        {
          name: 'pixelPitch',
          displayName: 'Pixel Pitch',
          type: 'number',
          default: 1,
          min: Number.MIN_VALUE,
          step: 0.1,
          description: 'Enter the square root of pixel area in your chosen length unit.',
        },
      ],
    };
  }
}
