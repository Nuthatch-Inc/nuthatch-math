export function clipMidpoint(a, b) {
  const sum = a + b;
  return Number.isFinite(sum) ? sum / 2 : a / 2 + b / 2;
}

export function clipHalfRange(a, b) {
  const difference = b - a;
  return Number.isFinite(difference) ? difference / 2 : b / 2 - a / 2;
}

// Callers processing arrays prepare the geometry once, without sample allocations.
export function softClipValue(value, a, b, center = clipMidpoint(a, b), radius = clipHalfRange(a, b)) {
  if (a === b) return a;
  // Adjacent subnormal bounds have no representable half-width/interior sample.
  if (radius === 0) return Math.max(a, Math.min(b, value));
  const difference = value - center;
  const position = Number.isFinite(difference) ? difference / radius : value / radius - center / radius;
  const distance = Math.abs(position);
  let result;
  if (distance > 1) {
    // Outside the interval measure from the nearer endpoint. tanh may
    // round to ±1 while the distance 2r/(1 + exp(2|t|)) is still large.
    // Scale by r before the second exponential factor to avoid underflow.
    const q = Math.exp(-distance);
    const offset = (radius * q) * (2 * q / (1 + q * q));
    result = position < 0 ? a + offset : b - offset;
  } else if (distance <= 1 / 32) {
    // Near the midpoint compute the correction to the input through t⁹.
    // This also retains signals whose normalized position rounds to zero.
    const t2 = position * position;
    const correction = 1 / 3 - t2 * (2 / 15 - t2 * (17 / 315 - t2 * 62 / 2835));
    result = value - ((difference * position) * position) * correction;
  } else {
    result = center + radius * Math.tanh(position);
  }
  return Math.max(a, Math.min(b, result));
}
