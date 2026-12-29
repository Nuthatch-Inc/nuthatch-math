import { UnaryOperation } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';
import { hankelSymbol } from '../transformNormalization.js';
import {
  computeHankel, validateHankelLength, hankelOrderError, HANKEL_MAX_ORDER,
} from '../../transforms/hankel.js';
import { getCachedOpenCV, getOpenCV } from '../../../opencv/opencv-loader.js';

function mathDefinition({ direction, order = 0 } = {}) {
  if (hankelOrderError(order)) return '?';
  const inverse = direction === 'inverse';
  const phase = inverse ? '\\imagunit' : '(-\\imagunit)';
  const factor = order === 0 ? '' : order === 1 ? phase : phase + '^{' + order + '}';
  const lines = inverse ? [
    'd=\\min(|n|,N-|n|)',
    'q=2\\pi d',
    'w(\\rho)=F(\\rho)J_{' + order + '}(q\\rho)',
    '\\tilde g[n]=2\\pi' + factor,
    '\\times\\int_0^{1/2}w(\\rho)\\,\\rho\\,d\\rho',
  ] : [
    'd=\\min(|k|,N-|k|)',
    'q=2\\pi d/N',
    'w(r)=g(r)J_{' + order + '}(qr)',
    'F[k]=2\\pi' + factor,
    '\\times\\int_0^{N/2}w(r)\\,r\\,dr',
  ];
  return '\\begin{gathered}' + lines.join('\\\\') + '\\end{gathered}';
}

export class HankelTransformOp extends UnaryOperation {
  constructor(params) {
    super({ direction: 'forward', order: 0 });
    this.setParams(params);
  }

  static getParameterError({ direction = 'forward', order = 0 } = {}) {
    return direction === 'forward' || direction === 'inverse'
      ? hankelOrderError(order) : 'Hankel direction must be Forward or Inverse.';
  }

  setParams(params = {}) {
    const error = HankelTransformOp.getParameterError(params);
    if (error) throw new RangeError(error);
    if (params.direction !== undefined) this.params.direction = params.direction;
    if (params.order !== undefined) this.params.order = params.order;
  }

  static backendReady() { return typeof getCachedOpenCV()?.gemm === 'function'; }
  static async prepareBackend() {
    const cv = await getOpenCV();
    if (typeof cv?.gemm !== 'function') throw new Error('Hankel transform requires OpenCV matrix multiplication.');
  }

  execute(input) {
    const n = input.real.length;
    validateHankelLength(n, this.params.order);
    return this.executeInto(input, { real: new Float64Array(n), imag: new Float64Array(n) });
  }

  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    const { direction, order } = this.params;
    computeHankel(getCachedOpenCV(), input, output, direction === 'inverse', order);
    output.dimension = input.real.length;
    output.zeroCentered = input.zeroCentered ?? true;
    output.isRealOnly = (order % 2 ? input.isImagOnly : input.isRealOnly) === true;
    output.isImagOnly = (order % 2 ? input.isRealOnly : input.isImagOnly) === true;
    output.hankelOrder = order;
    output.name = hankelSymbol(direction, false, order) + '[' + (input.name || 'f') + ']';
    return output;
  }

  getEquation(inputVar = 'f') {
    return hankelSymbol(this.params.direction, true, this.params.order) + '(' + inputVar + ')';
  }

  static getMetadata() {
    return {
      id: 'hankel', name: 'Hankel Transform', symbol: hankelSymbol(),
      description: 'Transform a radial profile into a spectrum or reconstruct one angular mode from frequency rings.',
      category: 'Transform', docPath: '/operationdoc/hankel.md',
      mathDefinition: mathDefinition(), getMathDefinition: mathDefinition,
      complexNote: 'Both directions average opposite samples of the radial profile. Odd orders swap real and imaginary.',
      parameters: [{
        name: 'direction', displayName: 'Direction', type: 'select', default: 'forward',
        options: [{ value: 'forward', label: 'Forward' }, { value: 'inverse', label: 'Inverse' }],
        description: 'Inverse reads bins spaced 1/N cycles per sample.',
      }, {
        name: 'order', displayName: 'Angular order', type: 'integer', default: 0,
        min: 0, max: HANKEL_MAX_ORDER, step: 1,
        description: 'Cycles per turn. Orders 1–36 allow up to 512 samples.',
      }],
    };
  }
}
