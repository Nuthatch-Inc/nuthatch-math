import { correlationEquation } from '../correlationEquation.js';
import { productBoundary, productBoundaryParameter, circularProductOptions, correlationNormalizationParameter, validateCorrelationNormalization } from '../correlationParameters.js';
/**
 * CorrelateOp - Cross-correlation of two signals
 *
 * Cross-correlation using Roger Easton's definition:
 * (f ⋆ m)[n] = sum_k f[k] * m*[k - n]
 *
 * In frequency domain via FFT:
 * f ⋆ m = IFFT(FFT(f) · FFT(m)*)
 *
 * where * denotes complex conjugate.
 *
 * This measures the similarity between f and shifted versions of m.
 * The reference function m is conjugated and shifted.
 */

import { CircularProductWorkspace } from './CircularProductWorkspace.js';
import { BinaryOperation } from '../BinaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

export class CorrelateOp extends BinaryOperation {
  constructor(params = {}) {
    super();
    this.params = {
      boundary: productBoundary(params.boundary),
      normalize: validateCorrelationNormalization(params.normalize ?? 'reference-energy', 1),
    };
  }

  execute(inputA, inputB) {
    return this.executeInto(inputA, inputB, {
      real: new Float64Array(inputA.real.length),
      imag: new Float64Array(inputA.real.length),
    });
  }

  executeInto(inputA, inputB, output) {
    validatePointwiseBuffers(inputA, output, inputB);
    const dimension = inputA.real.length;
    const zeroCentered = inputA.zeroCentered ?? true;
    const { normalize, boundary } = this.params;
    const options = circularProductOptions('correlate', normalize, dimension, zeroCentered, boundary);
    if (this.workspace?.dimension !== dimension || this.workspace.boundary !== options.boundary) {
      this.workspace = new CircularProductWorkspace(dimension, options.boundary);
    }
    this.workspace.executeInto(inputA, inputB, output, options);

    const nameA = inputA.name || 'f';
    const nameB = inputB.name || 'g';
    const name = `(${nameA} ⋆ ${nameB})`;
    output.dimension = dimension;
    output.zeroCentered = zeroCentered;
    output.circularProductNormalization = normalize;
    output.productBoundary = options.boundary;
    output.name = name;
    const normalizedPureReference = normalize === 'reference-standard'
      && (inputB.isRealOnly === true || inputB.isImagOnly === true);
    output.isRealOnly = normalizedPureReference ? inputA.isRealOnly === true
      : (inputA.isRealOnly === true && inputB.isRealOnly === true) || (inputA.isImagOnly === true && inputB.isImagOnly === true);
    output.isImagOnly = normalizedPureReference ? inputA.isImagOnly === true
      : (inputA.isRealOnly === true && inputB.isImagOnly === true) || (inputA.isImagOnly === true && inputB.isRealOnly === true);
    return output;
  }

  getEquation(inputAVar = 'f', inputBVar = 'g') {
    return correlationEquation('correlate', inputAVar, inputBVar, this.params.normalize, this.params.boundary);
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    const boundary = productBoundary(params.boundary === undefined ? this.params.boundary : params.boundary);
    if (params.normalize !== undefined) this.params.normalize = validateCorrelationNormalization(params.normalize, 1);
    this.params.boundary = boundary;
  }

  clone() {
    return new CorrelateOp(this.getParams());
  }

  static getMetadata() {
    return {
      id: 'correlate',
      name: 'Cross-Correlation',
      symbol: '\\star',
      description: 'Circular or zero-extended cross-correlation on the input grid',
      category: 'Linear',
      docPath: '/operationdoc/correlation.md',
      mathDefinition: 'f \\star g',
      getMathDefinition: ({ normalize, boundary } = {}) => correlationEquation('correlate', 'f', 'g', normalize, boundary),
      parameters: [correlationNormalizationParameter(1), productBoundaryParameter()],
    };
  }
}
