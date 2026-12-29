// A signed scale has two adjacent legal steps on opposite sides of zero.
// Allow for floating-point residue from repeated decimal steps.
export function reachesZero(current, change) {
  return Math.abs(current + change) <= 8 * Number.EPSILON * Math.abs(change);
}

// Bounds are expressed in the same display units as the value being edited.
export function validParameterNumber(value, min, max, integer = false, nonZero = false, multipleOf) {
  return Number.isFinite(value)
    && (multipleOf == null || (multipleOf > 0 && Number.isInteger(value / multipleOf)))
    && (!nonZero || value !== 0)
    && (!integer || Number.isInteger(value))
    && (!Number.isFinite(min) || value >= min)
    && (!Number.isFinite(max) || value <= max);
}
