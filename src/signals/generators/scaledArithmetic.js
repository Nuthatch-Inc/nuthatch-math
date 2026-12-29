import { binaryExponent, productSumQuotient, scaleByPowerOfTwo } from '../../math/binaryParts.js';

// Keep ordinary samples on the direct path. At the extremes an intermediate
// can underflow or overflow despite a representable final value.
export function scaledExponential(amplitude, exponent, factor = 1) {
  if (amplitude === 0 || factor === 0) return 0;
  const direct = (amplitude * Math.exp(exponent)) * factor;
  if (Number.isFinite(direct) && direct !== 0) return direct;
  return Math.sign(amplitude) * Math.sign(factor)
    * Math.exp(Math.log(Math.abs(amplitude)) + Math.log(Math.abs(factor)) + exponent);
}

export function lineValue(x, amplitude, center, width) {
  const u = (x - center) / width;
  if (Number.isFinite(u) && (Math.abs(u) >= 2 ** -1022 || x === center)) return amplitude * u;

  // The difference or quotient can overflow, or the quotient can lose bits
  // as a subnormal, even when the scaled sample is representable.
  const exponent = binaryExponent(Math.abs(width));
  return productSumQuotient(amplitude, x, -amplitude, center, width / 2 ** exponent, exponent);
}

export function scaledIntegerPower(x, amplitude, center, width, exponent, absolute = false) {
  if (amplitude === 0) return 0;
  if (exponent === 0) return amplitude;
  if (exponent === 1) {
    const value = lineValue(x, amplitude, center, width);
    return absolute ? Math.sign(amplitude) * Math.abs(value) : value;
  }
  const difference = x - center;
  const u = difference / width;
  const power = Math.pow(absolute ? Math.abs(u) : u, exponent);
  if (Number.isFinite(power) && (Math.abs(power) >= 2 ** -1022 || x === center)) return amplitude * power;

  // Separate powers of two before raising the bounded ratio to n (2…20).
  // If the subtraction overflowed, retain its extra factor of two as well.
  const shift = Number(!Number.isFinite(difference));
  const delta = shift ? x / 2 - center / 2 : difference;
  const dx = binaryExponent(Math.abs(delta)), b = binaryExponent(Math.abs(width));
  const a = binaryExponent(Math.abs(amplitude));
  const ratio = (delta / 2 ** dx) / (width / 2 ** b);
  const scaled = (amplitude / 2 ** a) * Math.pow(absolute ? Math.abs(ratio) : ratio, exponent);
  return scaleByPowerOfTwo(scaled, a + exponent * (dx + shift - b));
}
