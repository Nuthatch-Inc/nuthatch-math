/**
 * NormalizeOp - Normalize signal to have unit energy or peak value
 *
 * Parameters:
 * - mode: 'energy' | 'peak' - Normalization mode
 */

import { normalizeEquation, normalizeLessonDefinition, normalizeNote, normalizeParameters } from '../sampleReductionEquations.js';
import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';
import { normalizeComplexInto, normalizationMode } from '../normalizationDivisors.js';

export class NormalizeOp extends UnaryOperation {
  constructor(params = {}) {
    super({ ...params, mode: normalizationMode(params.mode) });
  }

  setParams(params) {
    this.params = { ...this.params, ...params, mode: normalizationMode(params.mode === undefined ? this.params.mode : params.mode) };
  }

  execute(input) {
    const dimension = input.real.length;
    return this.executeInto(input, {
      real: new Float64Array(dimension),
      imag: new Float64Array(dimension),
    });
  }

  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    const real = input.real;
    const imag = input.imag;

    if (this.params.mode !== 'energy' && this.params.mode !== 'peak') {
      throw new Error(`Unsupported normalization mode: ${this.params.mode}`);
    }

    normalizeComplexInto(real, imag, output.real, output.imag, this.params.mode);

    const name = `norm(${input.name || 'f'})`;
    copySampleGrid(input, output);
    output.name = name;
    output.isRealOnly = input.isRealOnly;
    output.isImagOnly = input.isImagOnly === true;
    return output;
  }

  getEquation(inputVar = 'f') {
    return normalizeEquation(inputVar, this.params.mode);
  }

  getParameterMetadata() {
    return normalizeParameters();
  }

  static getMetadata() {
    return {
      id: 'normalize',
      name: 'Normalize',
      symbol: 'norm',
      description: 'Normalize signal to unit energy or peak value',
      category: 'Arithmetic',
      docPath: '/operationdoc/normalize.md',
      mathDefinition: normalizeLessonDefinition(),
      getMathDefinition: normalizeLessonDefinition,
      complexNote: normalizeNote,
      parameters: normalizeParameters(),
    };
  }
}
