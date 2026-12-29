import { correlationEquation } from '../correlationEquation.js';
import { productBoundary, productBoundaryParameter, circularProductOptions, convolutionNormalizationParameter, validateConvolutionNormalization } from '../correlationParameters.js';
/**
 * ConvolveOp - Convolution on the original sample grid
 *
 * Convolution in time domain via FFT:
 * f * g = IFFT(FFT(f) · FFT(g))
 *
 * The default is circular. Zero outside takes an N-sample window of the padded product.
 */

import { CircularProductWorkspace } from './CircularProductWorkspace.js';
import { BinaryOperation } from '../BinaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

export class ConvolveOp extends BinaryOperation {
  constructor(params = {}) {
    super();
    this.params = {
      boundary: productBoundary(params.boundary),
      normalize: validateConvolutionNormalization(params.normalize ?? 'filter-standard', 1),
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
    const options = circularProductOptions('convolve', normalize, dimension, zeroCentered, boundary);
    if (this.workspace?.dimension !== dimension || this.workspace.boundary !== options.boundary) {
      this.workspace = new CircularProductWorkspace(dimension, options.boundary);
    }
    this.workspace.executeInto(inputA, inputB, output, options);

    const nameA = inputA.name || 'f';
    const nameB = inputB.name || 'g';
    const name = `(${nameA} * ${nameB})`;
    output.dimension = dimension;
    output.zeroCentered = zeroCentered;
    output.circularProductNormalization = normalize;
    output.productBoundary = options.boundary;
    output.name = name;
    const normalizedPureReference = normalize === 'filter-standard'
      && (inputB.isRealOnly === true || inputB.isImagOnly === true);
    output.isRealOnly = normalizedPureReference ? inputA.isRealOnly === true
      : (inputA.isRealOnly === true && inputB.isRealOnly === true) || (inputA.isImagOnly === true && inputB.isImagOnly === true);
    output.isImagOnly = normalizedPureReference ? inputA.isImagOnly === true
      : (inputA.isRealOnly === true && inputB.isImagOnly === true) || (inputA.isImagOnly === true && inputB.isRealOnly === true);
    return output;
  }

  getEquation(inputAVar = 'f', inputBVar = 'g') {
    return correlationEquation('convolve', inputAVar, inputBVar, this.params.normalize, this.params.boundary);
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    const boundary = productBoundary(params.boundary === undefined ? this.params.boundary : params.boundary);
    if (params.normalize !== undefined) this.params.normalize = validateConvolutionNormalization(params.normalize, 1);
    this.params.boundary = boundary;
  }

  clone() {
    return new ConvolveOp(this.getParams());
  }

  static getMetadata() {
    return {
      id: 'convolve',
      name: 'Convolution',
      symbol: '*',
      description: 'Circular or zero-extended linear convolution on the input grid',
      category: 'Linear',
      docPath: '/operationdoc/convolution.md',
      mathDefinition: 'f * g',
      getMathDefinition: ({ normalize, boundary } = {}) => correlationEquation('convolve', 'f', 'g', normalize, boundary),
      parameters: [convolutionNormalizationParameter(1), productBoundaryParameter()],
    };
  }
}
