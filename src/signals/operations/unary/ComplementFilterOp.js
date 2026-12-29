/** Build a bounded approximate inverse-filter kernel using unitary FFTs. */
import { complementOrder, complementSpectrum, complementEquation, COMPLEMENT_DEFINITION, COMPLEMENT_NOTE } from '../complementDefinition.js';
import { UnaryOperation } from '../UnaryOperation.js';
import { computeFFT1D, computeRelativeSpectrum1D, createInPlaceFFT1DWorkspace, NORMALIZE_ROOT_N } from '../../FFT1D.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

export class ComplementFilterOp extends UnaryOperation {
  constructor(params = {}) {
    super(params);
    this.order = complementOrder(params.order);
  }

  execute(input) {
    return this.executeInto(input, {
      real: new Float64Array(input.real.length),
      imag: new Float64Array(input.real.length),
    });
  }

  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    output.isImagOnly = false;
    if (this.fftWorkspace?.realIn.length !== input.real.length) {
      this.fftWorkspace = createInPlaceFFT1DWorkspace(input.real.length);
    }
    const real = input.real;
    const imag = input.imag;
    const zeroCentered = input.zeroCentered ?? true;
    const dimension = real.length;

    // Step 1: Forward FFT
    const fftResult = computeRelativeSpectrum1D(real, imag, zeroCentered, this.fftWorkspace);

    const { real: filteredReal, imag: filteredImag } = fftResult;
    const nonzero = complementSpectrum(filteredReal, filteredImag, this.order, filteredReal, filteredImag, fftResult.exponents);

    if (nonzero) {
      computeFFT1D(filteredReal, filteredImag, zeroCentered, true, NORMALIZE_ROOT_N, this.fftWorkspace, output);
    } else {
      output.real.fill(0);
      output.imag.fill(0);
    }

    const name = `ComplementFilter{${input.name || 'f'}}`;
    output.dimension = dimension;
    output.zeroCentered = zeroCentered;
    output.name = name;
    output.isRealOnly = !nonzero || input.isRealOnly === true;
    return output;
  }

  getEquation(inputVar = 'f') {
    return complementEquation(inputVar, this.getParams());
  }

  getParameterMetadata() {
    return [
      {
        name: 'order',
        displayName: 'Order',
        type: 'integer',
        default: 1,
        min: 1,
        max: 20,
        step: 1,
        description: 'Polynomial order (controls filter sharpness)',
      },
    ];
  }

  getParams() {
    return { order: this.order };
  }

  setParams(params) {
    if (params.order !== undefined) {
      this.order = complementOrder(params.order);
    }
  }

  clone() {
    return new ComplementFilterOp(this.getParams());
  }

  static getMetadata() {
    return {
      id: 'complement',
      name: 'Complement Filter',
      symbol: 'C',
      description: 'Construct a finite-series approximate inverse-filter kernel from the input spectrum.',
      category: 'Filter',
      docPath: '/operationdoc/complement.md',
      mathDefinition: COMPLEMENT_DEFINITION,
      complexNote: COMPLEMENT_NOTE,
      parameters: [
        {
          name: 'order',
          displayName: 'Order',
          type: 'integer',
          default: 1,
          min: 1,
          max: 20,
          step: 1,
          description: 'Polynomial order (controls filter sharpness)',
        },
      ],
    };
  }
}
