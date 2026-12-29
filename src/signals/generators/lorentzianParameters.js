// Peak-amplitude Lorentzian; the positive UI width is not the HWHM.
// Signed model widths are equivalent because the scaled coordinate is squared.
export function lorentzianParameters(params = {}) {
  const result = {
    amplitude: params.amplitude ?? 1,
    center: params.center ?? 0,
    width: params.width ?? 32,
  };
  if (!Object.values(result).every(Number.isFinite) || result.width === 0) {
    throw new RangeError('Lorentzian parameters must be finite numbers, with nonzero width.');
  }
  return result;
}

// Algebraic rescaling of the same rational function preserves representable
// tails without overflowing its squared denominator. Shared by both CPU APIs.
export function lorentzianValue(amplitude, normalized) {
  if (Math.abs(normalized) > 1) {
    const inverse = (1 / normalized) / (2 * Math.PI);
    return ((amplitude * inverse) * inverse) / (1 + inverse * inverse);
  }
  const quantity = 2 * Math.PI * normalized;
  return amplitude / (1 + quantity * quantity);
}
