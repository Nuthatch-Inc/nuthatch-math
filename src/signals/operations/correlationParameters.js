export const pairAverageOption = { value: 'pair-average', label: 'Average over pairs' };

export function usesCorrelationCoefficients(operationId, normalize) {
  return operationId === 'autocorrelate' ? (normalize ?? 'coefficient') === 'coefficient'
    : operationId === 'correlate' && normalize === 'output-coefficient';
}

// Every setting accepted from a saved calculation must also be selectable.
// Otherwise the menu can show its first option while the math uses another.
const outputOptions = [
  { value: 'none', label: 'None (raw output)' },
  { value: 'output-standard', label: 'Output: divide by N' },
];
const convolution = [
  ...outputOptions,
  { value: 'output-energy', label: 'Output: divide by √N' },
  { value: 'filter-standard', label: 'Filter: sum to 1' },
  { value: 'filter-energy', label: 'Filter: unit energy' },
];
const correlation = [
  ...outputOptions,
  pairAverageOption,
  { value: 'output-coefficient', label: 'Output: normalized correlation' },
  { value: 'output-projection', label: 'Output: divide by reference energy' },
  { value: 'reference-standard', label: 'Reference: sum to 1' },
  { value: 'reference-energy', label: 'Reference: unit energy' },
];
const convolution2D = convolution.filter(option => option.value !== 'filter-energy');
const correlation2D = correlation.filter(option => option !== pairAverageOption && option.value !== 'reference-standard');

function normalizationParameter(options, defaultMode) {
  return {
    name: 'normalize', displayName: 'Normalization', type: 'select',
    options: options.map(option => ({ ...option })), default: defaultMode,
  };
}

export function convolutionNormalizationParameter(dimension) {
  return normalizationParameter(dimension === 2 ? convolution2D : convolution, 'filter-standard');
}

export function correlationNormalizationParameter(dimension) {
  return normalizationParameter(dimension === 2 ? correlation2D : correlation, 'reference-energy');
}

// A pair counts whenever both sample coordinates are in the record, even
// when one of the values is zero. Both 1D operators keep the original lags.
export function correlationPairCount(length, lag, boundary) {
  return boundary === 'zero' ? length - Math.abs(lag) : length;
}

export function validateConvolutionNormalization(mode, dimension = 1) {
  const options = dimension === 2 ? convolution2D : convolution;
  if (!options.some(option => option.value === mode)) {
    throw new RangeError(`Unsupported ${dimension}D convolution normalization: ${mode}`);
  }
  return mode;
}

export function validateCorrelationNormalization(mode, dimension = 1) {
  const options = dimension === 2 ? correlation2D : correlation;
  if (!options.some(option => option.value === mode)) {
    throw new RangeError(`Unsupported ${dimension}D correlation normalization: ${mode}`);
  }
  return mode;
}

// Both modes keep the input coordinates and sample count. Older records
// omit this option and therefore retain their original period.
export function productBoundary(value = 'wrap') {
  if (value !== 'wrap' && value !== 'zero') throw new RangeError('Choose Wrap or Zero outside for the signal boundary.');
  return value;
}

export function productBoundaryParameter() {
  return {
    name: 'boundary', displayName: 'Boundary', type: 'select', default: 'wrap',
    options: [
      { value: 'wrap', label: 'Wrap (circular)' },
      { value: 'zero', label: 'Zero outside' },
    ],
  };
}

// The FFT executor and the fixed-reference matrix use the same normalization
// and conjugation contract. Normalizing the variable signal prevents a matrix.
export function circularProductOptions(operationId, mode, dimension, zeroCentered, boundary) {
  const convolution = operationId === 'convolve';
  if (!convolution && operationId !== 'correlate') throw new RangeError('Expected circular convolution or correlation.');
  const normalize = convolution
    ? validateConvolutionNormalization(mode ?? 'filter-standard')
    : validateCorrelationNormalization(mode ?? 'reference-energy');
  let referenceNormalization;
  if (normalize === 'filter-standard' || normalize === 'reference-standard') referenceNormalization = 'sum';
  if (['filter-energy', 'reference-energy', 'output-coefficient', 'output-projection'].includes(normalize)) referenceNormalization = 'energy';
  let outputScale = 1;
  if (normalize === 'output-standard') outputScale = 1 / dimension;
  if (normalize === 'output-energy') outputScale = 1 / Math.sqrt(dimension);
  return {
    zeroCentered, boundary: productBoundary(boundary), referenceNormalization, outputScale, conjugateReference: !convolution,
    pairAverage: normalize === pairAverageOption.value,
    projection: normalize === 'output-projection',
    signalNormalization: normalize === 'output-coefficient' ? 'energy' : undefined,
  };
}
