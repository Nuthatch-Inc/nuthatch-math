/**
 * ThresholdOp - Threshold operation (binary or to-zero)
 *
 * Compares each value against threshold and outputs high/low (binary)
 * or passes through / zeros (to-zero).
 *
 * Options:
 * - mode: 'binary' (default) outputs h/l, 'tozero' passes through or zeros
 * - absolute: If true (default), compare |value| to threshold
 * - invert: If true, flip which side passes
 * - complexMode: 'independent' (default) processes components separately,
 *               'magnitude' compares sqrt(r²+i²) to threshold
 */

import { resolveThresholdParams, validateThresholdParameters, updateThresholdParameters, thresholdsComponents } from '../thresholdParameters.js';
import { thresholdSamplesInto } from '../thresholdSamples.js';
import { thresholdLessonDefinition, thresholdEquation } from '../thresholdEquation.js';
import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

const usesBinaryLevels = ({ mode = 'binary' }) => mode === 'binary';

export class ThresholdOp extends UnaryOperation {
  constructor(params = {}) {
    super();
    this.params = resolveThresholdParams(params);
    validateThresholdParameters(this.params);
  }

  execute(input) {
    return this.executeInto(input, {
      real: new Float64Array(input.real.length),
      imag: new Float64Array(input.real.length),
    });
  }

  /**
   * Execute threshold into pre-allocated output buffers (zero allocation).
   * Used by the production evaluation path during parameter drag.
   */
  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    const real = input.real;
    const imag = input.imag;

    const { threshold, absolute, invert, outputHigh, outputLow, mode, complexMode } = this.params;
    const isTozero = mode === 'tozero';
    thresholdSamplesInto(real, imag, output, this.params);

    const zeroPasses = invert ? !(0 >= threshold) : 0 >= threshold;
    const zeroOutput = zeroPasses ? outputHigh : outputLow;
    output.isRealOnly = isTozero
      ? input.isRealOnly
      : complexMode === 'magnitude' || (input.isRealOnly === true && zeroOutput === 0);
    output.isImagOnly = input.isImagOnly === true && (isTozero || (complexMode !== 'magnitude' && zeroOutput === 0));
    const absStr = absolute ? '|' : '';
    output.name = `thresh(${absStr}${input.name || 'f'}${absStr}, ${threshold})`;
    copySampleGrid(input, output);
    return output;
  }

  getEquation(inputVar = 'f') {
    return thresholdEquation(this.params, inputVar);
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    this.params = updateThresholdParameters(this.params, params);
  }

  clone() {
    return new ThresholdOp(this.getParams());
  }

  static getMetadata() {
    return {
      id: 'threshold',
      name: 'Threshold',
      symbol: 'T',
      description: 'Binary or to-zero threshold',
      category: 'Nonlinear',
      docPath: '/operations/nonlinear/threshold.md',
      mathDefinition: 'T(v) = \\begin{cases} h & |v| \\geq t \\\\ l & |v| < t \\end{cases}',
      getMathDefinition: params => thresholdLessonDefinition(params),
      complexNote: 'In independent mode, v is one component. In magnitude mode, z is the whole complex sample.',
      parameters: [
        {
          name: 'threshold',
          displayName: 'Threshold (t)',
          type: 'number',
          default: 0.5,
        },
        {
          name: 'mode',
          displayName: 'Mode',
          type: 'select',
          options: [
            { value: 'binary', label: 'Binary (h or l)' },
            { value: 'tozero', label: 'To-zero (pass or zero)' },
          ],
          default: 'binary',
        },
        {
          name: 'absolute',
          displayName: 'Absolute',
          visibleWhen: thresholdsComponents,
          type: 'boolean',
          default: true,
          description: 'Use |value|',
        },
        {
          name: 'invert',
          displayName: 'Invert',
          type: 'boolean',
          default: false,
          description: 'Swap pass/fail',
        },
        {
          name: 'complexMode',
          displayName: 'Complex',
          type: 'select',
          options: [
            { value: 'independent', label: 'Real/Imag independently' },
            { value: 'magnitude', label: 'Magnitude' },
          ],
          default: 'independent',
        },
        {
          name: 'outputHigh',
          visibleWhen: usesBinaryLevels,
          displayName: 'High output (h)',
          type: 'number',
          default: 1,
        },
        {
          name: 'outputLow',
          visibleWhen: usesBinaryLevels,
          displayName: 'Low output (l)',
          type: 'number',
          default: 0,
        },
      ],
    };
  }
}
