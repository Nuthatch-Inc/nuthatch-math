import { checkOptions, requireBoolean, requireChannel, imaginaryChannel } from '../validation.js';

const signalKeys = [
  'real', 'imag', 'dimension', 'zeroCentered', 'isRealOnly', 'isImagOnly', 'transformAxis',
  // Allow results from generate1D, computeFFT1D or another operate1D call.
  'type', 'mode', 'params', 'inputHasImaginary', 'inverse', 'normalization', 'backend', 'operation',
];

export function signal1D(input) {
  checkOptions(input, signalKeys);
  const { real, imag, zeroCentered = true, isRealOnly = imag === undefined,
    isImagOnly = false, transformAxis } = input;
  requireBoolean('zeroCentered', zeroCentered);
  requireBoolean('isRealOnly', isRealOnly);
  requireBoolean('isImagOnly', isImagOnly);
  requireChannel('real', real, input.dimension);
  if (!real.length) throw new RangeError('An operation requires at least one sample.');
  const imaginary = imaginaryChannel(real, imag);
  // An explicit channel guarantee can let the operator skip work. Never
  // infer such a guarantee from all-zero samples or silently discard data.
  if ((isRealOnly && isImagOnly) || (isRealOnly && imag && imag.some(value => value !== 0))
      || (isImagOnly && real.some(value => value !== 0))) {
    throw new RangeError('The channel declarations disagree with the input samples.');
  }
  return {
    real: real instanceof Float64Array ? real : Float64Array.from(real),
    imag: imaginary instanceof Float64Array ? imaginary : Float64Array.from(imaginary),
    dimension: real.length, zeroCentered, isRealOnly, isImagOnly, transformAxis,
  };
}
