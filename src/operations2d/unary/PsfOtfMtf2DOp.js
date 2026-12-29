/**
 * PsfOtfMtf2DOp - Derive the PSF, OTF, or MTF from a complex pupil.
 *
 *   display: 'psf' (|F{P}|^2, real)
 *          | 'otf' (F{PSF}, normalized, complex)
 *          | 'mtf' (|OTF|, real)
 *
 * Input is the complex pupil P = A exp(j phi), with phi in radians. The
 * app's array bridge uses the shared FFT kernels (KissFFT WASM when ready).
 * Library GPU shaders are not a second live app implementation.
 *
 * Chirplet Handbook, optics article: psf-otf-mtf.md
 */

import {
  incoherentPSF,
  otfFromPupil,
  mtfFromOTF,
} from '../../signals/optics2d/psfOtfMtf.js';
import { cachedSpectrum, filterPlanes } from '../../signals/optics2d/opticalSpectrum.js';
import { fftOutputOrigin2D } from '../../signals/coordinateOrder2D.js';
import { pupilProfile } from '../util/pupilProfile.js';
import { psfOutputName, ringMeasurementParameter, ringMeasurementError } from '../../signals/optics2d/psfOutput.js';

// For P = a or P = i·a with real a, every product P[n] conj(P[n+k])
// is real. A general complex pupil can have arbitrarily weak phase.
const realTransfer = input => input?.isRealOnly === true || input?.isImagOnly === true;

export class PsfOtfMtf2DOp {
  constructor(params = {}) {
    this.params = { display: 'mtf', measureRings: false };
    this.setParams(params);
  }

  executeOpenCV(realIn, imagIn, rows, cols, input = {}) {
    const centered = input.zeroCentered !== false;
    const outputOrigin = fftOutputOrigin2D(cols, rows, centered, input.yAxisMode);
    const { display, measureRings } = this.params;
    if (display === 'psf') {
      const { psf, peak, idealPeak, strehl } = incoherentPSF(
        realIn, imagIn, rows, cols, { outputOrigin, includeStrehl: true });
      // A phase ramp can displace the peak. Read the on-axis intensity from
      // the same normalized array, at the declared origin in framebuffer order.
      const onAxis = psf[outputOrigin.y * cols + outputOrigin.x];
      const result = { real: psf, imag: new Float64Array(rows * cols),
        psfMetrics: { peak, idealPeak, strehl, onAxis } };
      if (measureRings) result.radialProfile = pupilProfile(psf, rows, cols, outputOrigin, 'intensity');
      return result;
    }
    // OTF, MTF and its ring measurements all use the same complex field.
    // Transferring an OTF result to the editor detaches its two buffers.
    const otf = cachedSpectrum(realIn, imagIn, rows, cols, input.workspace, {
      prepare: otfFromPupil, shift: outputOrigin,
      compute: () => otfFromPupil(realIn, imagIn, rows, cols, outputOrigin),
    });
    if (display === 'otf') return filterPlanes(otf, input.workspace);
    const real = mtfFromOTF(otf, rows, cols);
    const result = { real, imag: new Float64Array(rows * cols) };
    if (measureRings) result.radialProfile = pupilProfile(real, rows, cols, outputOrigin, 'mtf');
    return result;
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    const error = PsfOtfMtf2DOp.getParameterError(params);
    if (error) throw new RangeError(error);
    if (params.display !== undefined) this.params.display = params.display;
    if (params.measureRings !== undefined) this.params.measureRings = params.measureRings;
  }

  static getParameterError(params = {}) {
    try { psfOutputName(params.display); }
    catch (error) { return error.message; }
    return ringMeasurementError(params.measureRings);
  }

  static getOutputIsRealOnly(input, params = {}) {
    return psfOutputName(params.display ?? 'mtf') !== 'OTF' || realTransfer(input);
  }

  static getDomain() {
    return 'opencv';
  }

  static getMetadata() {
    return {
      id: 'psf-otf-mtf',
      name: 'PSF / OTF / MTF',
      symbol: '\\mathrm{MTF}',
      description: 'Derive the point-spread, optical-transfer, or modulation-transfer function from a pupil',
      category: 'Optics',
      docKey: 'psf-otf-mtf',
      mathDefinition: '\\mathrm{PSF} = \\frac{|\\mathcal{F}\\{P\\}|^2}{\\sum |\\mathcal{F}\\{P\\}|^2},\\ \\mathrm{OTF} = \\mathcal{F}\\{\\mathrm{PSF}\\},\\ \\mathrm{MTF} = |\\mathrm{OTF}|',
      parameters: [
        {
          name: 'display',
          displayName: 'Output',
          type: 'select',
          default: 'mtf',
          options: [
            { value: 'psf', label: 'PSF · Point spread' },
            { value: 'otf', label: 'OTF · Optical transfer' },
            { value: 'mtf', label: 'MTF · Modulation transfer' },
          ],
        },
        ringMeasurementParameter,
      ],
    };
  }
}
