// Shared model and continuous-polar boundary for the constant family.
export function constantParameters(params = {}, complex = false) {
  const result = complex
    ? {amplitudeReal: params.amplitudeReal ?? 1, amplitudeImag: params.amplitudeImag ?? 0}
    : {amplitude: params.amplitude ?? 1};
  if (!Object.values(result).every(Number.isFinite)) {
    throw new RangeError('Constant amplitudes must be finite numbers.');
  }
  return result;
}
