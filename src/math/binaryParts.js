import { binaryExponent, binary64Units, divideBinary64Units, squaredMagnitudeDifference } from '../precision.js';
export {
  binaryExponent, binaryParts, binary64Units, binary64UnitDivider, divideBinary64Units,
  squaredMagnitudeDifference,
} from '../precision.js';

// Recover the low part of a finite binary64 addition from its rounded sum.
export function additionResidual(a, b, sum) {
  return Math.abs(a) >= Math.abs(b) ? (a - sum) + b : (b - sum) + a;
}

// High part of Dekker's binary64 split. Callers bound the exponent so the
// multiplication is finite. Subtracting this part from value gives the low part.
export function splitHigh(value) {
  const split = (2 ** 27 + 1) * value;
  return split - (split - value);
}

// Exact product error with ordinary exponents. Both high products and
// their low parts must stay within the normal binary64 range.
export function productResidual(a, b, product) {
  const ah = splitHigh(a), bh = splitHigh(b);
  const al = a - ah, bl = b - bh;
  return (((ah * bh - product) + ah * bl) + al * bh) + al * bl;
}

// Four factors in this range leave enough room for both the rounded
// products and their low bits, even after summing a short filter.
const MIN_FACTOR = 2 ** -440, MAX_FACTOR = 2 ** 440;

export function needsProductScaling(value) {
  return value !== 0 && (Math.abs(value) < MIN_FACTOR || Math.abs(value) > MAX_FACTOR);
}

export function boundedNonzeroFactors(a, b, c, d) {
  return Math.min(Math.abs(a), Math.abs(b), Math.abs(c), Math.abs(d)) >= MIN_FACTOR &&
    Math.max(Math.abs(a), Math.abs(b), Math.abs(c), Math.abs(d)) <= MAX_FACTOR;
}

// The sum is exact for two opposite rounded products within a factor
// of two (Sterbenz's lemma). Restore the bits lost in multiplication.
export function boundedProductSum(a, b, c, d) {
  const first = a * b, second = c * d, sum = first + second;
  if (Math.abs(sum) < Math.min(Math.abs(first), Math.abs(second))) {
    return sum + (productResidual(a, b, first) + productResidual(c, d, second));
  }
  return sum;
}

// Dekker's split recovers the low part of a square at ordinary exponents.
function squareResidual(value, square) {
  const high = splitHigh(value), low = value - high;
  return ((high * high - square) + (2 * high) * low) + low * low;
}

export function squaredNormResidual(a, b, aa, bb, sum) {
  return additionResidual(aa, bb, sum) + squareResidual(a, aa) + squareResidual(b, bb);
}

// Apply the exponent in two steps when the power alone overflows or would
// round as a subnormal before it multiplies the significand.
export function scaleByPowerOfTwo(value, exponent) {
  if (value === 0) return value;
  if (exponent > 1023) return (value * 2 ** (exponent - 1023)) * 2 ** 1023;
  if (exponent < -1022) return (value * 2 ** (exponent + 1022)) * 2 ** -1022;
  return value * 2 ** exponent;
}

// (a*b + c*d) / (divisor * 2^divisorExponent) for finite inputs.
// Scale each output component separately, so a large real part cannot
// erase a representable imaginary part (or vice versa).
export function productSumQuotient(a, b, c, d, divisor, divisorExponent) {
  const ea = binaryExponent(Math.abs(a)), eb = binaryExponent(Math.abs(b));
  const ec = binaryExponent(Math.abs(c)), ed = binaryExponent(Math.abs(d));
  const firstExponent = ea + eb, secondExponent = ec + ed;
  const exponent = Math.max(firstExponent, secondExponent);
  if (exponent === -Infinity) return a * b + c * d;
  const x = a === 0 ? 0 : a / 2 ** ea, y = b === 0 ? 0 : b / 2 ** eb;
  const u = c === 0 ? 0 : c / 2 ** ec, v = d === 0 ? 0 : d / 2 ** ed;
  const p = x * y, q = u * v;
  const left = 2 ** (firstExponent - exponent), right = 2 ** (secondExponent - exponent);
  const first = p * left, second = q * right, sum = first + second;
  // The two products can round to opposites even when the exact sum
  // is nonzero. Split the bounded factors before aligning their errors.
  const low = productResidual(x, y, p) * left + productResidual(u, v, q) * right;
  const combined = sum + (additionResidual(first, second, sum) + low);
  const result = scaleByPowerOfTwo(combined / divisor, exponent - divisorExponent);
  if (divisor === 1 && divisorExponent === 0 && combined !== 0) {
    // Rounding before rescaling can erase which side of a subnormal
    // midpoint or the overflow boundary the exact product sum lies on.
    // Only resolve ambiguous unnormalized results in exact units of 2^-2148.
    const halfUnit = Math.abs(result) <= 2 ** -1022 && (Math.abs(combined) * 2 ** (exponent + 1074)) % 1 === .5;
    const overflowEdge = Math.abs(result) >= Number.MAX_VALUE && Math.abs(combined) * 2 ** (exponent - 1023) <= 2;
    if (halfUnit || overflowEdge) {
      const units = binary64Units(a) * binary64Units(b) + binary64Units(c) * binary64Units(d);
      return divideBinary64Units(units, 1n << 1074n);
    }
  }
  return result;
}

// For close peaks compare the original components. Equal or swapped absolute
// components are common in real signals and symmetric diffraction patterns.
export function hasLargerMagnitude(x, y, u, v) {
  const a = Math.max(Math.abs(x), Math.abs(y)), b = Math.min(Math.abs(x), Math.abs(y));
  const c = Math.max(Math.abs(u), Math.abs(v)), d = Math.min(Math.abs(u), Math.abs(v));
  if (a <= c && b <= d) return false;
  if (a >= c && b >= d) return true;
  // A unit-amplitude sampled wave produces many adjacent rounded norms.
  // Resolve ordinary exponents to twice the precision before exact arithmetic.
  if (Math.max(a, c) < 2 ** 500) {
    const aa = a * a, bb = b * b, cc = c * c, dd = d * d;
    const first = aa + bb, second = cc + dd;
    const difference = (first - second) +
      (squaredNormResidual(a, b, aa, bb, first) - squaredNormResidual(c, d, cc, dd, second));
    const uncertainty = 16 * Number.EPSILON ** 2 * Math.max(first, second) + 32 * Number.MIN_VALUE;
    if (Math.abs(difference) > uncertainty) return difference > 0;
  }
  return squaredMagnitudeDifference(a, b, c, d).coefficient > 0n;
}
