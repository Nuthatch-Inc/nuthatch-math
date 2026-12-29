export function transformAxisFamily(operationId) {
  if (operationId === 'walsh-hadamard') return operationId;
  if (operationId === 'dct' || operationId === 'idct') return 'dct';
  // Power Spectrum takes the squared magnitude of a forward FFT on that FFT's grid.
  if (operationId === 'powerSpectrum' || operationId === 'ifft') return 'fft';
  if (operationId === 'fft' || operationId === 'hartley' || operationId === 'hankel') return operationId;
}

// The sample frame survives in a linked result for a matching inverse.
// These coefficients are numbered from the first entry even on that frame.
export function isModeAxis(axis) {
  return axis === 'dct' || axis === 'sequency' || axis === 'hadamard';
}

// Reverse and Transform read offsets from the displayed zero. The original
// centering still belongs to the sample frame needed by a later inverse.
export function indexOrigin1D(input) {
  return (input.zeroCentered ?? true) && !isModeAxis(input.transformAxis)
    ? Math.floor(input.real.length / 2) : 0;
}

// These keep the input coordinate system. Reverse changes which value is
// sampled at k (it reads −k modulo N), while retaining the same output grid.
const axisPreservingOperations = new Set([
  'real', 'imag', 'magnitude', 'squaredMagnitude', 'phase', 'decibels',
  'scale', 'offset', 'negate', 'conjugate', 'invert', 'abs', 'sgn',
  'sqrt', 'square', 'power', 'exp', 'gamma', 'digamma', 'log', 'clip', 'threshold', 'quantize', 'waveletShrink',
  'normalize', 'subtractMean', 'reverse', 'shift', 'transform',
  // These operate on the supplied sequence. Even those using an FFT
  // internally return one value at each of the original positions.
  'hilbert', 'derivative', 'integral', 'delta-of-function',
  'lowpass', 'highpass', 'bandpass', 'causal-filter', 'complement', 'wavelet-band',
]);

export function preservesTransformAxis(operationId) {
  return axisPreservingOperations.has(operationId);
}

const arithmeticOperations = new Set(['add', 'subtract', 'multiply', 'divide']);

export function isArithmeticOperation(operationId) {
  return arithmeticOperations.has(operationId);
}

export function operationResultAxis(operationId, operandAxis, rightAxis, params) {
  if (isArithmeticOperation(operationId)) return operandAxis === rightAxis ? operandAxis : undefined;
  if (operationId === 'autocorrelate' || operationId === 'correlate') return 'lag';
  if (operationId === 'cepstrum') return 'quefrency';
  if (preservesTransformAxis(operationId)) return operandAxis;
  if (operationId === 'dct') return 'dct';
  if (operationId === 'idct') return 'samples';
  if (operationId === 'walsh-hadamard') {
    const order = params?.order === undefined ? 'sequency' : params.order;
    if (order !== 'sequency' && order !== 'hadamard') return undefined;
    return operandAxis === order ? 'samples' : order;
  }
  // Repeating a forward ring integral still outputs bins. Only the
  // explicit inverse interprets the input as a spectrum and returns samples.
  if (operationId === 'hankel') return params?.direction === 'inverse' ? 'samples' : 'hankel';
  // Untagged input to an inverse is conventionally supplied as a spectrum.
  if (operationId === 'ifft') return operandAxis === 'samples' ? 'fft' : 'samples';
  const family = transformAxisFamily(operationId);
  if (family) return operandAxis === family ? 'samples' : family;
}
