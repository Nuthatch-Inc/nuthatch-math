/**
 * DetectorDqe2DOp - Detective quantum efficiency from MTF (operand A) and NPS
 * (operand B): DQE = dbar^2 * MTF^2 / (qbar * NPS). Both operands are real maps
 * on the same grid (centered or corner-origin). Shared pointwise array bridge;
 * the historic domain name is 'opencv', but this operation needs no FFT.
 *
 * Chirplet Handbook, optics article: detector-dqe.md
 */

import { computeDQE } from '../../signals/optics2d/detectorNPS.js';
import { detectorDqeParameterError } from '../../signals/optics2d/detectorDqeDefinition.js';
import { OperationInputError } from '../OperationInputError.js';

export class DetectorDqe2DOp {
  constructor(params = {}) {
    const error = detectorDqeParameterError(params);
    if (error) throw new RangeError(error);
    this.params = {
      meanSignal: params.meanSignal ?? 1000,
      quanta: params.quanta ?? 1000,
    };
  }

  executeOpenCV(realA, imagA, realB, imagB, rows, cols, resultMetadata) {
    const real = this.executeRealOpenCV(realA, realB, rows, cols, resultMetadata);
    return { real, imag: new Float64Array(real.length) };
  }

  executeRealOpenCV(realA, realB, rows, cols, resultMetadata, { forUpload = false } = {}) {
    if (!Number.isSafeInteger(rows) || rows < 1 || !Number.isSafeInteger(cols) || cols < 1 || realA?.length !== rows * cols || realB?.length !== rows * cols) {
      throw new RangeError('DQE requires matching rectangular MTF and NPS maps');
    }
    // A = MTF, B = NPS (both real).
    let dqe;
    try {
      dqe = computeDQE(realA, realB, this.params, forUpload ? Float32Array : Float64Array);
    } catch (error) {
      if (error instanceof RangeError) throw new OperationInputError(error.message);
      throw error;
    }
    // The aligned NPS and the result use the same bottom-up logical rows.
    // Allocate a mask only when a displayed result contains an invalid bin.
    if (resultMetadata) {
      const first = realB.indexOf(0);
      if (first !== -1) {
        const unavailableSamples = new Uint8Array(realB.length);
        for (let i = first; i < realB.length; i++) unavailableSamples[i] = realB[i] === 0;
        resultMetadata.unavailableSamples = unavailableSamples;
      }
    }
    return dqe;
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    const error = detectorDqeParameterError({ ...this.params, ...params });
    if (error) throw new RangeError(error);
    if (params.meanSignal !== undefined) this.params.meanSignal = params.meanSignal;
    if (params.quanta !== undefined) this.params.quanta = params.quanta;
  }

  static getParameterError(params) { return detectorDqeParameterError(params); }

  static getOutputIsRealOnly() {
    return true;
  }

  static getDomain() {
    return 'opencv';
  }

  static getMetadata() {
    return {
      id: 'detector-dqe',
      name: 'Detective Quantum Efficiency',
      symbol: '\\mathrm{DQE}',
      description: 'DQE from MTF (A) and NPS (B): dbar^2 MTF^2 / (qbar NPS)',
      category: 'Optics',
      docKey: 'detector-dqe',
      mathDefinition: '\\mathrm{DQE}(f) = \\frac{\\bar d^2\\,\\mathrm{MTF}^2(f)}{\\bar q\\,\\mathrm{NPS}(f)}',
      complexNote: 'Uses the real MTF and NPS. At zero NPS the cursor shows — and the output stores 0.',
      parameters: [
        { name: 'meanSignal', displayName: 'Mean Signal (dbar)', type: 'number', default: 1000, step: 100, description: 'Large-area mean signal' },
        { name: 'quanta', displayName: 'Quanta (qbar)', type: 'number', default: 1000, min: Number.MIN_VALUE, step: 100, description: 'Incident quanta per area · use the NPS area unit' },
      ],
    };
  }
}
