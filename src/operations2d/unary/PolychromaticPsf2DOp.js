/**
 * PolychromaticPsf2DOp - Broadband PSF: spectrally weighted sum of monochromatic
 * PSFs from real pupil amplitude. The optional imaginary channel encodes
 * optical path difference in nm. The default path difference is zero.
 * Output is the real PSF, normalized to unit sum. Shared KissFFT WASM array bridge (historic domain name 'opencv').
 *
 * Chirplet Handbook, optics article: polychromatic-psf.md
 */

import { pupilProfile } from '../util/pupilProfile.js';
import { ringMeasurementParameter } from '../../signals/optics2d/psfOutput.js';
import { polychromaticPSF } from '../../signals/optics2d/polychromaticPSF.js';

import { fftOutputOrigin2D } from '../../signals/coordinateOrder2D.js';
import { fftshift2D } from '../../signals/optics2d/opticsFFT.js';
import { hasSpectralRange, polychromaticBand, polychromaticParameterError, MAX_POLYCHROMATIC_SAMPLES } from '../../signals/optics2d/polychromaticDefinition.js';

export class PolychromaticPsf2DOp {
  static readsRealInputOnly(params) { return !params?.opdFromImaginary; }

  constructor(params = {}) {
    const error = polychromaticParameterError(params);
    if (error) throw new RangeError(error);
    this.params = {
      bandMin: params.bandMin ?? 0.45e-6,
      bandMax: params.bandMax ?? 0.65e-6,
      count: params.count ?? 5,
      spectralBalance: params.spectralBalance ?? 0,
      opdFromImaginary: params.opdFromImaginary ?? false,
      measureRings: params.measureRings ?? false,
    };
  }

  executeOpenCV(realIn, imagIn, rows, cols, input = {}) {
    const N = rows * cols;
    // Amplitude and path are separate real maps. Packing both in one
    // document keeps their sample coordinates and saved edits together.
    const path = this.params.opdFromImaginary ? imagIn : null;
    const opd = new Float64Array(path?.length ?? N);
    if (path) {
      for (let i = 0; i < path.length; i++) opd[i] = path[i] * 1e-9;
    }
    // Repeating a single wavelength changes neither its phase nor the
    // normalized intensity. Preserve the student's count for later edits.
    const band = hasSpectralRange(this.params) ? this.params : { ...this.params, count: 1 };
    const res = polychromaticPSF(realIn, opd, rows, cols, { ...polychromaticBand(band), workspace: input.workspace });
    if (!res) return null;
    // Wavelength scaling uses the conventional FFT center. Move the completed
    // image by the difference between that center and the requested origin.
    const origin = fftOutputOrigin2D(cols, rows, input.zeroCentered !== false, input.yAxisMode);
    const shiftX = (origin.x - Math.floor(cols / 2) + cols) % cols;
    const shiftY = (origin.y - Math.floor(rows / 2) + rows) % rows;
    const real = shiftX || shiftY ? fftshift2D(res.psf, rows, cols, { x: shiftX, y: shiftY }) : res.psf;
    const result = { real, imag: input.forUpload ? null : new Float64Array(N) };
    if (this.params.measureRings) result.radialProfile = pupilProfile(real, rows, cols, origin, 'intensity');
    return result;
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    const error = polychromaticParameterError({ ...this.params, ...params });
    if (error) throw new RangeError(error);
    if (params.bandMin !== undefined) this.params.bandMin = params.bandMin;
    if (params.bandMax !== undefined) this.params.bandMax = params.bandMax;
    if (params.count !== undefined) this.params.count = params.count;
    if (params.spectralBalance !== undefined) this.params.spectralBalance = params.spectralBalance;
    if (params.measureRings !== undefined) this.params.measureRings = params.measureRings;
    if (params.opdFromImaginary !== undefined) this.params.opdFromImaginary = params.opdFromImaginary;
  }

  static getParameterError(params) { return polychromaticParameterError(params); }

  static getOutputIsRealOnly() {
    return true;
  }

  static getDomain() {
    return 'opencv';
  }

  static getMetadata() {
    return {
      id: 'polychromatic-psf',
      name: 'Polychromatic PSF',
      symbol: '\\mathrm{PSF}_{\\text{poly}}',
      description: 'Diffraction from a real pupil amplitude with adjustable wavelength weights',
      category: 'Optics',
      docKey: 'polychromatic-psf',
      mathDefinition: '\\mathrm{PSF}_{\\text{poly}}=Q/\\sum Q,\\quad Q=\\sum_k w_k s_k^{-2}\\allowbreak\\mathcal{B}[p_k](x/s_k,y/s_k)',
      complexNote: 'The real part sets pupil amplitude. Zero balance gives equal weights.',
      parameters: [
        // HTML steps start at min. Keep the lower bound strictly positive
        // without shifting the default 10 nm increments by a picometre.
        { name: 'bandMin', displayName: 'Band Min (m)', type: 'number', default: 0.45e-6, min: Number.MIN_VALUE, maxParameter: 'bandMax', step: 1e-8, description: 'Shortest wavelength' },
        { name: 'bandMax', displayName: 'Band Max (m)', type: 'number', default: 0.65e-6, min: Number.MIN_VALUE, minParameter: 'bandMin', step: 1e-8, description: 'Longest wavelength' },
        { name: 'count', displayName: 'Samples', type: 'integer', default: 5, min: 1, max: MAX_POLYCHROMATIC_SAMPLES, step: 1, description: 'One sample uses the band midpoint' },
        { name: 'spectralBalance', displayName: 'Spectral balance', type: 'number', default: 0,
          min: -1, max: 1, step: .1, visibleWhen: hasSpectralRange,
          description: '−1 short, +1 long' },
        { name: 'opdFromImaginary', displayName: 'Use imaginary input as optical path difference (nm)',
          type: 'boolean', default: false },
        ringMeasurementParameter,
      ],
    };
  }
}
