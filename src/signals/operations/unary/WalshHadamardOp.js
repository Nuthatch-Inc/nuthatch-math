import { UnaryOperation } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';
import { walshHadamardEquation, walshHadamardSymbol } from '../walshHadamardNotation.js';
import { validateWalshLength, validateWalshOrder } from '../../transforms/walshHadamard.js';
import { prepareWalsh, walshReady, WalshWorkspace } from '../../transforms/walshHadamardWasm.js';

const parameters = [{
  name: 'order', displayName: 'Order', type: 'select', default: 'sequency',
  options: [{ value: 'sequency', label: 'Sequency' }, { value: 'hadamard', label: 'Hadamard' }],
}];

function note({ order } = {}) {
  const basis = order === 'hadamard' ? 'Hadamard uses Sylvester block order.' : 'Sequency row k changes sign k times.';
  return basis + ' Repeat with the same order to recover the input.';
}

export class WalshHadamardOp extends UnaryOperation {
  constructor(params = {}) {
    super({ order: validateWalshOrder(params.order) });
  }

  static getParameterError(params = {}) {
    try { validateWalshOrder(params.order); }
    catch (error) { return error.message; }
  }

  setParams({ order = this.params.order } = {}) {
    this.params.order = validateWalshOrder(order);
  }

  static backendReady() { return walshReady(); }
  static prepareBackend() { return prepareWalsh(); }

  execute(input) {
    const n = validateWalshLength(input.real.length);
    return this.executeInto(input, { real: new Float64Array(n), imag: new Float64Array(n) });
  }

  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    const n = validateWalshLength(input.real.length);
    const { order } = this.params;
    this.workspace ??= new WalshWorkspace();
    if (input.isImagOnly === true) output.real.fill(0);
    else this.workspace.transform(input.real, output.real, order);
    if (input.isRealOnly === true) output.imag.fill(0);
    else this.workspace.transform(input.imag, output.imag, order);
    output.dimension = n;
    // Keep the input frame for reconstruction. Coefficients are always
    // numbered from zero in the displayed order, with no sample rotation.
    output.zeroCentered = input.zeroCentered ?? true;
    output.isRealOnly = input.isRealOnly === true;
    output.isImagOnly = input.isImagOnly === true;
    output.walshOrder = order;
    output.name = 'WHT[' + (input.name || 'f') + ']';
    return output;
  }

  getParameterMetadata() { return parameters; }
  getEquation(input = 'f') { return walshHadamardEquation(input, this.params); }

  static getMetadata() {
    return {
      id: 'walsh-hadamard', name: 'Walsh–Hadamard', symbol: walshHadamardSymbol(),
      description: 'Fast Walsh–Hadamard transform (WHT) on a power-of-two record in sample order.',
      category: 'Transform', docPath: '/operationdoc/walsh-hadamard.md',
      mathDefinition: '\\begin{gathered}W[k]=\\frac{1}{\\sqrt N}\\sum_{n=0}^{N-1} s_{kn}f[n]\\\\ s_{kn}\\in\\{-1,+1\\}\\end{gathered}',
      complexNote: note(), getComplexNote: note, parameters,
    };
  }
}
