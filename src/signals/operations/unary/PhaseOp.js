/**
 * PhaseOp - Compute phase angle of a complex signal
 *
 * Output real = atan2(im, re)
 * Output imag = 0
 *
 * Parameters:
 * - unwrap: If true, unwrap the phase to remove 2π discontinuities
 */

import { complexPhase } from '../../complexRepresentations.js';
import { representationBoolean, phaseEquation, phaseLessonDefinition } from '../representationParameters.js';
import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';
import { PhaseUnwrapper1D } from '../../PhaseUnwrapper1D.js';

export class PhaseOp extends UnaryOperation {
  constructor(params = {}) {
    super();
    this.unwrap = false;
    this.setParams(params);
  }

  execute(input) {
    return this.executeInto(input, {
      real: new Float64Array(input.real.length),
      imag: new Float64Array(input.real.length),
    });
  }

  /**
   * Execute into pre-allocated output buffers (zero allocation)
   */
  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    const real = input.real;
    const imag = input.imag;
    const dimension = real.length;

    for (let i = 0; i < dimension; i++) {
      output.real[i] = complexPhase(real[i], imag[i]);
      output.imag[i] = 0;
    }

    if (this.unwrap && dimension > 1) {
      if (this.wrappedPhase?.length !== dimension) {
        this.wrappedPhase = new Float64Array(dimension);
      }
      this.wrappedPhase.set(output.real);
      PhaseUnwrapper1D.unwrapItohInto(this.wrappedPhase, output.real);
    }

    copySampleGrid(input, output);
    output.isRealOnly = true;
    output.isImagOnly = false;
    output.name = `∠${input.name || 'f'}`;
    return output;
  }

  getEquation(inputVar = 'f') {
    return phaseEquation(inputVar, this.getParams());
  }

  getParams() {
    return { unwrap: this.unwrap };
  }

  setParams(params) {
    if (params.unwrap !== undefined) this.unwrap = representationBoolean(params.unwrap, 'Unwrap');
  }

  clone() {
    return new PhaseOp(this.getParams());
  }

  static getMetadata() {
    return {
      id: 'phase',
      name: 'Phase',
      symbol: '\\angle f',
      description: 'Compute the phase angle of a complex signal: ∠f = atan2(im, re)',
      category: 'Complex',
      docPath: '/operationdoc/phase.md',
      mathDefinition: phaseLessonDefinition(),
      getMathDefinition: phaseLessonDefinition,
      complexNote: 'Real radians; wrapped range [-π, π], zero at zero magnitude. Unwrap starts at sample 0.',
      parameters: [
        {
          name: 'unwrap',
          displayName: 'Unwrap Phase',
          type: 'boolean',
          default: false,
          description: 'Unwrap phase to remove 2π discontinuities',
        },
      ],
    };
  }
}
