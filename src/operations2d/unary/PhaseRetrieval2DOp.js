/**
 * PhaseRetrieval2DOp - Gerchberg-Saxton phase retrieval. The input is the
 * measured Fourier magnitude; the object-plane amplitude constraint is a
 * built-in unit-amplitude shape (full field, or a disk of given radius). Output
 * is the recovered complex field. CPU-only (getDomain() === 'opencv').
 *
 * Chirplet Handbook, optics article: phase-retrieval-2d.md
 */

import { objectRowStart, phaseRetrievalParameters, validatePhaseRetrievalGrid, MAX_PHASE_RETRIEVAL_ITERATIONS } from '../../signals/optics2d/phaseRetrievalDefinition.js';
import { shift2DInto } from '../../opencv/fft2d.js';
import { fftOutputOrigin2D } from '../../signals/coordinateOrder2D.js';
import { computeGerchbergSaxton } from '../../signals/optics2d/phaseRetrieval.js';

export class PhaseRetrieval2DOp {
  constructor(params = {}) {
    this.params = phaseRetrievalParameters(params);
  }

  executeOpenCV(realIn, imagIn, rows, cols, { zeroCentered = true, yAxisMode = 'math', workspace } = {}) {
    validatePhaseRetrievalGrid(rows, cols);
    const N = rows * cols;
    if (realIn?.length !== N || imagIn?.length !== N) throw new RangeError('Input channels must match rows × columns');
    let fourierMag = new Float64Array(N), objectAmp = new Float64Array(N);
    const radius = this.params.supportRadius, cy = (rows - 1) / 2;
    for (let i = 0; i < N; i++) {
      if (!Number.isFinite(realIn[i]) || !Number.isFinite(imagIn[i])) throw new RangeError('Phase retrieval requires finite input channels');
      fourierMag[i] = Math.hypot(realIn[i], imagIn[i]);
    }
    for (let y = 0; y < rows; y++) {
      const inset = objectRowStart(cols, Math.abs(y - cy), radius);
      objectAmp.fill(1, y * cols + inset, (y + 1) * cols - inset);
    }
    // The shared solver uses natural order. Both measurement and constraint
    // must use the same coordinate permutation; return in the input's layout.
    const origin = fftOutputOrigin2D(cols, rows, zeroCentered, yAxisMode);
    const shifted = origin.x !== 0 || origin.y !== 0;
    if (shifted) {
      const natural = { real: new Float64Array(N), imag: new Float64Array(N) };
      shift2DInto(fourierMag, objectAmp, rows, cols, natural, -origin.y, -origin.x);
      fourierMag = natural.real; objectAmp = natural.imag;
    }
    const result = computeGerchbergSaxton(fourierMag, objectAmp, rows, cols, {
      ...this.params, collectErrors: false, traceAmplitude: true, workspace,
    });
    const { phaseTrace } = result;
    if (!shifted) return { real: result.real, imag: result.imag, phaseTrace };
    const displayed = { real: new Float64Array(N), imag: new Float64Array(N) };
    shift2DInto(result.real, result.imag, rows, cols, displayed, origin.y, origin.x);
    return { ...displayed, phaseTrace };
  }

  getParams() { return { ...this.params }; }

  setParams(params) {
    this.params = phaseRetrievalParameters({ ...this.params, ...params });
  }

  static getOutputIsRealOnly() {
    return false;
  }

  static getDomain() {
    return 'opencv';
  }

  static getMetadata() {
    return {
      id: 'phase-retrieval-2d',
      name: 'Phase Retrieval (Gerchberg-Saxton)',
      symbol: '\\operatorname{GS}(f)',
      description: 'Estimate a complex object from Fourier magnitude and a fixed unit-amplitude shape',
      category: 'Optics',
      docKey: 'phase-retrieval-2d',
      mathDefinition: 'g_K=\\mathcal{F}^{-1}G_K,\\quad G_{k+1}=P_B\\mathcal{F}P_A\\mathcal{F}^{-1}G_k',
      parameters: [
        { name: 'iterations', displayName: 'Iterations', type: 'integer', default: 50, min: 1, max: MAX_PHASE_RETRIEVAL_ITERATIONS, step: 1, description: '1–1000 cycles' },
        { name: 'supportRadius', displayName: 'Unit-Amplitude Radius (px)', type: 'number', default: 0, min: 0, step: 1, description: '0 for full field' },
        { name: 'seed', displayName: 'Seed', type: 'integer', default: 1, min: 0, max: 0xffffffff, step: 1, description: 'Sets the starting phase' },
      ],
    };
  }
}
