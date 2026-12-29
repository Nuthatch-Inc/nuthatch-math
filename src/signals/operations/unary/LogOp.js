/**
 * LogOp - Compute the complex natural logarithm of a signal
 *
 * For complex z = r·e^(iθ):
 * log(z) = log(r) + iθ = log(|z|) + i·arg(z)
 */

import { logComplexMagnitude } from '../../logComplexMagnitude.js';
import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';
import { logEquation } from '../representationParameters.js';

function validateBase(b) {
  if (!['e', '10', '2'].includes(b)) throw new RangeError('Logarithm base must be e, 10 or 2');
}

export class LogOp extends UnaryOperation {
  constructor(params = {}) {
    super();
    this.params = {
      b: params.b ?? 'e', // 'e', '10', or '2'
    };
    validateBase(this.params.b);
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
    const dimension = real.length;

    const { b } = this.params;

    // Determine the log base divisor
    let logDivisor = 1;
    if (b === '10') {
      logDivisor = Math.log(10);
    } else if (b === '2') {
      logDivisor = Math.log(2);
    }

    for (let n = 0; n < dimension; n++) {
      const re = real[n];
      const im = imag[n];
      output.real[n] = logComplexMagnitude(re, im) / logDivisor;
      // The phase at zero is undefined; retain the documented zero placeholder.
      output.imag[n] = re === 0 && im === 0 ? 0 : Math.atan2(im, re) / logDivisor;
    }

    const baseName = b === 'e' ? 'ln' : `log${b}`;
    const name = `${baseName}(${input.name || 'f'})`;
    copySampleGrid(input, output);
    output.name = name;
    output.isRealOnly = false;
    output.isImagOnly = false;
    return output;
  }

  getEquation(inputVar = 'f') {
    return logEquation(inputVar, this.params);
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    if (params.b !== undefined) {
      validateBase(params.b);
      this.params.b = params.b;
    }
  }

  clone() {
    return new LogOp(this.getParams());
  }

  static getMetadata() {
    return {
      id: 'log',
      name: 'Logarithm',
      symbol: 'log(f)',
      description: 'Compute the complex logarithm of a signal',
      category: 'Math',
      docPath: '/operations/math/log.md',
      mathDefinition: '\\log_b(f) = \\frac{\\ln|f| + \\imagunit \\arg(f)}{\\ln(b)}',
      complexNote: 'At zero the logarithm is undefined. Plots marks the real part as −∞.',
      parameters: [
        {
          name: 'b',
          displayName: 'Base',
          type: 'select',
          options: ['e', '10', '2'],
          default: 'e',
          description: 'Choose e for the natural logarithm.'
        },
      ],
    };
  }
}
