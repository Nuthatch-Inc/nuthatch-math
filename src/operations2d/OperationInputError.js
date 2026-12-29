// A mathematical restriction the student can address in the source signal.
// Report it in the editor without treating a valid edit as a software fault.
export class OperationInputError extends RangeError {}

// Check the small set of levels that determines a real output image.
// A black field is valid. A nonzero field lost entirely on upload isn't.
export function requireSampleRange(levels, message) {
  let peak = 0;
  for (const value of levels) peak = Math.max(peak, Math.abs(value));
  const stored = Math.fround(peak);
  if (!Number.isFinite(stored) || (peak > 0 && stored === 0)) throw new OperationInputError(message);
}
