// Polynomial-phase chirps use real integer powers on both sides of the origin.
// Fractional powers on negative coordinates require a different signal contract.
export function validateChirpExponent(value) {
  if (!Number.isInteger(value) || value < 1 || value > 1000) {
    throw new RangeError('Chirp exponent must be an integer from 1 to 1000.');
  }
  return value;
}

// Conservative Float64 routing budget for fractional coordinates. Integer
// grids can use the generator's exact modular reduction instead.
export function exceedsChirpPhaseBudget(distance, width, exponent) {
  const logBase = Math.log2(distance) - Math.log2(Math.abs(width));
  const logError = exponent * logBase + Math.log2(Math.PI * (exponent + 8) * Number.EPSILON);
  return logError > Math.log2(.001);
}

export function validatedChirpParams(params) {
  for (const name of ['amplitude', 'center', 'width', 'phase']) {
    if (!Number.isFinite(params[name])) throw new RangeError(`Chirp ${name} must be finite.`);
  }
  if (params.width === 0) throw new RangeError('Chirp width must be nonzero.');
  validateChirpExponent(params.exponent);
  return params;
}
