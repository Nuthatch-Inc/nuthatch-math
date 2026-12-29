// Prepare scalar rotation coefficients once per edit. Exact quarter turns
// need exact zeroes: residual trig error can change a discontinuous strip or
// rectangle membership. This does not snap nearby angles or evaluate pixels.
export function rotationDirection(rotation) {
  if (rotation === 0 || Math.abs(rotation) === 2 * Math.PI) return [1, 0];
  if (Math.abs(rotation) === Math.PI) return [-1, 0];
  if (rotation === Math.PI / 2) return [0, 1];
  if (rotation === -Math.PI / 2) return [0, -1];
  return [Math.cos(rotation), Math.sin(rotation)];
}

// Reduce the integer product before converting it to an angle. In particular
// a large row/column pair can still land exactly on a quarter turn.
export function sampledRotation(numerator, period) {
  let remainder = numerator % period;
  if (remainder > period / 2) remainder -= period;
  if (remainder < -period / 2) remainder += period;
  const turns = remainder / period;
  // At the diagonal directions the Hartley sum must cancel exactly
  // when sine and cosine have opposite signs.
  if (Math.abs(turns) === 1 / 8 || Math.abs(turns) === 3 / 8) {
    return [Math.abs(turns) < 1 / 4 ? Math.SQRT1_2 : -Math.SQRT1_2, Math.sign(turns) * Math.SQRT1_2];
  }
  return rotationDirection(2 * Math.PI * turns);
}
