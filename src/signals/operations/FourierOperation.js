import { transformNormalization1D, validateTransformNormalization, fourierEquation, fourierDefinition } from './transformNormalization.js';
import { UnaryOperation } from './UnaryOperation.js';
import { FFTInputError } from '../fftDimension.js';
import { computeFFT1D, createFFT1DStaging, NORMALIZE_ROOT_N, NORMALIZE_N, NORMALIZE_NONE } from '../FFT1D.js';
import { validatePointwiseBuffers } from './validatePointwiseBuffers.js';
import {
  DEFAULT_FOURIER_TYPE,
  FOURIER_TYPE_OPTIONS,
  normalizeFourierType,
} from '../fourierTypes.js';

const FOURIER_TYPE_PARAMETER = {
  name: 'fourierType',
  displayName: 'Fourier Type',
  type: 'select',
  options: FOURIER_TYPE_OPTIONS.map(({ value, label, name }) => ({
    value,
    label: `${label} - ${name}`,
  })),
  default: DEFAULT_FOURIER_TYPE,
  description: 'Display preset only; does not change the transform',
  presentationOnly: true,
};

const fourierParameters = [transformNormalization1D, FOURIER_TYPE_PARAMETER];

export class FourierOperation extends UnaryOperation {
  constructor(inverse, params = {}) {
    super({
      ...params,
      normalization: validateTransformNormalization(params.normalization ?? 'rootN'),
      fourierType: normalizeFourierType(params.fourierType),
    });
    this.inverse = inverse;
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
    if (this.fftWorkspace?.realIn.length !== input.real.length) {
      this.fftWorkspace = createFFT1DStaging(input.real.length);
    }
    const real = input.real;
    const imag = input.imag;
    const zeroCentered = input.zeroCentered ?? true;

    // Map normalization string to constant
    let normMode = NORMALIZE_ROOT_N;
    if (this.params.normalization === 'N') normMode = NORMALIZE_N;
    else if (this.params.normalization === 'none') normMode = NORMALIZE_NONE;

    const result = computeFFT1D(real, imag, zeroCentered, this.inverse, normMode,
      this.fftWorkspace, output, { requireFiniteInput: true });
    if (!result) throw new FFTInputError(real, imag, zeroCentered, this.inverse);
    output.fourierNormalization = this.params.normalization;
    output.dimension = real.length;
    output.zeroCentered = zeroCentered;
    output.name = this.inverse ? `F^-1[${input.name || 'F'}]` : `F[${input.name || 'f'}]`;
    output.isRealOnly = false;
    output.isImagOnly = false;
    return output;
  }

  getEquation(inputVar = this.inverse ? 'F' : 'f') {
    return fourierEquation(this.inverse, inputVar, this.params.normalization);
  }

  setParams(params) {
    if (params.normalization !== undefined) validateTransformNormalization(params.normalization);
    super.setParams(params);
  }

  getParameterMetadata() {
    return fourierParameters;
  }
}

export function fourierOperationMetadata(inverse, { id, name, symbol, description }) {
  return {
    id, name, symbol, description,
    category: 'Transform',
    docPath: `/operationdoc/${id}.md`,
    mathDefinition: fourierDefinition(inverse, 1),
    getMathDefinition: (params = {}) => fourierDefinition(inverse, 1, params.normalization),
    parameters: fourierParameters,
  };
}
