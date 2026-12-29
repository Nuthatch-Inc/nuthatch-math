import { centralDifference } from '../../centralDifference.js';
import { additionResidual, binary64Units, divideBinary64Units } from '../../../math/binaryParts.js';
import {
  validateCalculusParameters, calculusParameterError, calculusEquation, derivativeStencils, derivativeSymbol,
} from '../calculusDefinition.js';
import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

const formulas = {
  central: '\\frac{f_{n+1}-f_{n-1}}{2}',
  forward: 'f_{n+1}-f_n',
  backward: 'f_n-f_{n-1}',
  second: 'h_n-h_{n-1}',
};

function derivativeLessonDefinition({ circular = true, stencil = 'central' } = {}) {
  const symbol = derivativeSymbol(stencil);
  // Write the second difference as two short first differences so the
  // weights and both boundaries fit even in the 200 px operation panel.
  const lines = stencil === 'second' ? ['h_n=' + formulas.forward] : [];
  if (circular) {
    lines.push(`${symbol} f_n=${formulas[stencil]}`, 'f_{n+N}=f_n');
  } else {
    lines.push(`g=${symbol} f`, `g_n=${formulas[stencil]}`, '(0<n<N-1)');
    if (stencil === 'second') lines.push('g_0=g_1', 'g_{N-1}=g_{N-2}');
    else lines.push('g_0=f_1-f_0', 'g_{N-1}=f_{N-1}-f_{N-2}');
  }
  return `\\begin{gathered}${lines.join('\\\\')}\\end{gathered}`;
}

function secondDifference(left, center, right) {
  // Two increments avoid overflowing 2*center. Keep their rounding errors
  // when large opposite increments cancel around a small center value.
  const a = left - center, b = right - center;
  const total = a + b;
  if (Number.isFinite(total)) {
    const residual = additionResidual(left, -center, a) + additionResidual(right, -center, b);
    return residual === 0 ? total : total + (additionResidual(a, b, total) + residual);
  }
  if (!Number.isFinite(left) || !Number.isFinite(center) || !Number.isFinite(right)) return total;
  // An individual increment may overflow even if the result fits.
  return divideBinary64Units(binary64Units(left) - 2n * binary64Units(center) + binary64Units(right), 1);
}

function differentiate(samples, output, { stencil, circular }) {
  const end = samples.length - 1;
  if (end < 0) return;
  if (end === 0) {
    output[0] = samples[0] - samples[0];
    return;
  }
  if (stencil === 'forward') {
    for (let i = 0; i < end; i++) output[i] = samples[i + 1] - samples[i];
    output[end] = circular ? samples[0] - samples[end] : output[end - 1];
  } else if (stencil === 'backward') {
    for (let i = 1; i <= end; i++) output[i] = samples[i] - samples[i - 1];
    output[0] = circular ? samples[0] - samples[end] : output[1];
  } else if (stencil === 'second') {
    for (let i = 1; i < end; i++) output[i] = secondDifference(samples[i - 1], samples[i], samples[i + 1]);
    // At open edges the nearest complete three-point stencil faces inward.
    output[0] = circular ? secondDifference(samples[end], samples[0], samples[1]) : output[1];
    output[end] = circular ? secondDifference(samples[end - 1], samples[end], samples[0]) : output[end - 1];
  } else {
    for (let i = 1; i < end; i++) output[i] = centralDifference(samples[i + 1], samples[i - 1]);
    output[0] = circular ? centralDifference(samples[1], samples[end]) : samples[1] - samples[0];
    output[end] = circular ? centralDifference(samples[0], samples[end - 1]) : samples[end] - samples[end - 1];
  }
}

export class DerivativeOp extends UnaryOperation {
  constructor(params = {}) {
    super();
    validateCalculusParameters('derivative', params, 1);
    this.params = {
      stencil: params.stencil ?? 'central',
      circular: params.circular ?? true,
    };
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

    const { circular, stencil } = this.params;
    if (!circular && stencil === 'second' && dimension < 3) {
      throw new Error('Central second needs at least three samples with Circular off.');
    }
    if (!circular && dimension < 2) throw new Error('Non-circular derivative requires at least two samples.');

    if (input.isImagOnly === true) output.real.fill(0);
    else differentiate(real, output.real, this.params);
    if (input.isRealOnly === true) output.imag.fill(0);
    else differentiate(imag, output.imag, this.params);
    copySampleGrid(input, output);
    output.name = calculusEquation('derivative', input.name || 'f', this.params, 1, false);
    output.isRealOnly = input.isRealOnly;
    output.isImagOnly = input.isImagOnly === true;
    return output;
  }

  getEquation(inputVar = 'f') {
    return calculusEquation('derivative', inputVar, this.params);
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    validateCalculusParameters('derivative', params, 1);
    if (params.stencil !== undefined) this.params.stencil = params.stencil;
    if (params.circular !== undefined) this.params.circular = params.circular;
  }

  clone() {
    return new DerivativeOp(this.getParams());
  }

  static getParameterError(params) { return calculusParameterError('derivative', params, 1); }

  static getMetadata() {
    return {
      id: 'derivative',
      name: 'Derivative',
      symbol: 'D',
      description: 'First or second finite differences at unit sample spacing',
      category: 'Calculus',
      docPath: '/operationdoc/derivative.md',
      mathDefinition: derivativeLessonDefinition(),
      getMathDefinition: derivativeLessonDefinition,
      parameters: [
        {
          name: 'stencil',
          displayName: 'Stencil',
          type: 'select',
          options: derivativeStencils,
          default: 'central',
          description: 'Choose which samples contribute to each difference',
        },
        {
          name: 'circular',
          displayName: 'Circular',
          type: 'boolean',
          default: true,
          description: 'Use circular boundary conditions (wrap around)',
        },
      ],
    };
  }
}
