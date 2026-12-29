import { validateWalshLength, validateWalshOrder } from '../../signals/transforms/walshHadamard.js';
import { walshHadamardEquation, walshHadamardSymbol } from '../../signals/operations/walshHadamardNotation.js';
import { OperationInputError } from '../OperationInputError.js';
import { walshHadamard2DGpu } from '../util/walshHadamard2DGpu.js';

function definition(params) {
  const basis = params?.order === 'hadamard' ? 'H' : 'S';
  return `${walshHadamardEquation('f', params)}=\\frac{${basis}_y f ${basis}_x^{\\mathsf T}}{\\sqrt{N_x N_y}}`;
}

export class WalshHadamard2DOp {
  constructor(params = {}) {
    this.order = validateWalshOrder(params.order);
  }

  getParams() { return { order: this.order }; }
  setParams(params) {
    if (params.order !== undefined) this.order = validateWalshOrder(params.order);
  }

  static getDomain() { return 'gpu'; }
  static getOutputRange() { return null; }
  static getOutputIsRealOnly(input) { return input?.isRealOnly === true; }
  static getOutputIsImagOnly(input) { return input?.isImagOnly === true; }

  static getParameterError(params = {}) {
    try { validateWalshOrder(params.order); }
    catch (error) { return error.message; }
    return null;
  }

  static validateExecutionDimensions(params, width, height) {
    const error = this.getParameterError(params);
    if (error) throw new OperationInputError(error);
    try {
      validateWalshLength(width);
      validateWalshLength(height);
    } catch {
      throw new OperationInputError(`Walsh–Hadamard needs a power of two on each axis (1, 2, 4, 8, …). This input is ${width} × ${height}.`);
    }
  }

  execute(input, output, _suspend, yAxisMode = 'math') {
    if (!input || !output) return false;
    WalshHadamard2DOp.validateExecutionDimensions(this.getParams(), input.dimX, input.dimY);
    return walshHadamard2DGpu(input, output, this.order, yAxisMode);
  }

  static getMetadata() {
    return {
      id: 'walsh-hadamard',
      name: 'Walsh–Hadamard',
      symbol: walshHadamardSymbol(),
      description: 'Transform each axis with patterns of +1 and −1. Each length must be a power of two.',
      category: 'Transforms',
      mathDefinition: definition(),
      getMathDefinition: definition,
      complexNote: 'Apply the same order twice to recover the input.',
      parameters: [{
        name: 'order',
        displayName: 'Order',
        type: 'select',
        default: 'sequency',
        options: [
          { value: 'sequency', label: 'Sequency' },
          { value: 'hadamard', label: 'Hadamard' },
        ],
        description: 'Sequency counts sign changes. Hadamard keeps the Sylvester row order.',
      }],
    };
  }
}
