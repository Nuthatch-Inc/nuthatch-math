/** Fractional span of finite, ordered bounds, including spans wider than a double. */
export function scaledRangeSpan(lower, upper, fraction) {
  const span = upper - lower;
  return Number.isFinite(span) ? span * fraction : upper * fraction - lower * fraction;
}

/** Position in an ordered interval, including intervals wider than a double. */
export function rangeFraction(value, lower, upper) {
  const span = upper - lower;
  const offset = value - lower;
  if (Number.isFinite(span) && Number.isFinite(offset)) return offset / span;
  return (value / 2 - lower / 2) / (upper / 2 - lower / 2);
}

export function interpolateRange(lower, upper, fraction) {
  if (fraction === 0 || lower === upper) return lower;
  if (fraction === 1) return upper;
  const span = upper - lower;
  if (!Number.isFinite(span)) return (1 - fraction) * lower + fraction * upper;
  // Round once at the subnormal step, including midpoints next to an odd step.
  if (span < 2 ** -1022) {
    return (lower / Number.MIN_VALUE + fraction * (span / Number.MIN_VALUE)) * Number.MIN_VALUE;
  }
  return lower + fraction * span;
}

/** Closest finite endpoint when a padded display range extends beyond binary64. */
export function finiteRangeEndpoint(value, unit) {
  return Math.max(-Number.MAX_VALUE, Math.min(Number.MAX_VALUE, value * unit));
}
