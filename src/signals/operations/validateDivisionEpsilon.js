export function validateDivisionEpsilon(epsilon) {
  if (!Number.isFinite(epsilon) || epsilon <= 0) {
    throw new RangeError('Division epsilon must be a finite positive number');
  }
}
