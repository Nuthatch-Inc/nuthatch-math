/**
 * PartialCoherence2DOp - van Cittert-Zernike complex degree of coherence from a
 * source intensity distribution: mu = F{ I_source } / I_total (centered, mu(0)=1).
 * Output is complex. Uses shared FFTs (KissFFT WASM in the initialized app).
 *
 * Chirplet Handbook, optics article: partial-coherence.md
 */

import { vanCittertZernike } from '../../signals/optics2d/partialCoherence.js';

export class PartialCoherence2DOp {
  static readsRealInputOnly() { return true; }

  constructor(params = {}) {
    this.params = {};
  }

  executeOpenCV(realIn, imagIn, rows, cols, input = {}) {
    return vanCittertZernike(realIn, rows, cols, {
      zeroCentered: input.zeroCentered ?? true, yAxisMode: input.yAxisMode, forUpload: input.forUpload,
    });
  }

  getParams() {
    return { ...this.params };
  }

  setParams() {}

  static getOutputIsRealOnly() {
    return false;
  }

  static getDomain() {
    return 'opencv';
  }

  static getMetadata() {
    return {
      id: 'partial-coherence',
      name: 'Partial Coherence (van Cittert-Zernike)',
      symbol: '\\mu_{12}',
      description: 'Complex degree of coherence from a source intensity distribution',
      category: 'Optics',
      docKey: 'partial-coherence',
      mathDefinition: '\\mu_{12} = \\frac{\\mathcal{F}\\{ I_{\\text{source}} \\}}{\\sum I_{\\text{source}}},\\quad \\mu(0)=1',
      parameters: [],
    };
  }
}
