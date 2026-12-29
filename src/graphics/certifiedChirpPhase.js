import { PolarChirpPrecisionError } from '../radialChirpPeriod.js';
import { binaryParts, reducedPhase } from '../signals/generators/chirpPhase.js';

export function floorDivide(value, positiveDivisor) {
  const quotient = value / positiveDivisor;
  return value < 0n && value % positiveDivisor !== 0n ? quotient - 1n : quotient;
}

// Nonnegative endpoint, rounded outwards at every fixed-point multiplication.
function powerEndpoint(base, exponent, bits, roundUp) {
  const multiply = (a, b) => roundUp ? -((-(a * b)) >> bits) : (a * b) >> bits;
  let result = 1n << bits;
  while (exponent > 0) {
    if (exponent % 2) result = multiply(result, base);
    exponent = Math.floor(exponent / 2);
    if (exponent) base = multiply(base, base);
  }
  return result;
}

function powerInterval(low, high, exponent, bits) {
  const lower = x => powerEndpoint(x, exponent, bits, false);
  const upper = x => powerEndpoint(x, exponent, bits, true);
  if (low >= 0n) return [lower(low), upper(high)];
  if (high <= 0n) return exponent % 2
    ? [-upper(-low), -lower(-high)] : [lower(-high), upper(-low)];
  if (exponent % 2) return [-upper(-low), upper(high)];
  return [0n, upper(high > -low ? high : -low)];
}

// Convert a coordinate enclosure to the centered phase in half-turns. Both
// coordinates use p fractional bits. Only return a value if the interval
// remained at most 2^-50 wide before reduction modulo two.
export function createIntervalChirpPhase({ center, width, exponent }) {
  const offset = binaryParts(center);
  const divisor = binaryParts(Math.abs(width));
  let lastPrecision, rootShift, scaledCenter, numeratorShift, denominator;

  return (low, high, precision) => {
    if (lastPrecision !== precision) {
      const common = Math.min(-precision, offset.shift);
      rootShift = BigInt(-precision - common);
      scaledCenter = offset.coefficient << BigInt(offset.shift - common);
      const shift = common - divisor.shift + precision;
      numeratorShift = BigInt(Math.max(0, shift));
      denominator = divisor.coefficient << BigInt(Math.max(0, -shift));
      lastPrecision = precision;
    }
    low = (low << rootShift) - scaledCenter;
    high = (high << rootShift) - scaledCenter;
    if (width < 0) [low, high] = [-high, -low];
    const start = floorDivide(low << numeratorShift, denominator);
    const end = -floorDivide(-high << numeratorShift, denominator);
    const bits = BigInt(precision);
    const [lower, upper] = powerInterval(start, end, exponent, bits);
    if (upper - lower > (1n << (bits - 50n))) return null;
    const unit = 1n << bits;
    // The certified interval may be narrower than 2^-50 but still contain
    // zero. For a tiny *unwrapped* power, take the power of the unrounded
    // midpoint instead. At 2^-20 even 1000 input ulps cost less than 2^-50.
    const small = unit >> 20n;
    if (lower >= -small && upper <= small) {
      const midpointDenominator = denominator << (bits + 1n);
      const value = (low + high) << numeratorShift;
      const ratio = Number.isFinite(Number(midpointDenominator))
        ? Number(value) / Number(midpointDenominator)
        : reducedPhase(value, midpointDenominator, 2n * midpointDenominator);
      return ratio ** exponent;
    }
    const twice = 2n * unit;
    const midpoint = (lower + upper) % (2n * twice);
    if (precision < 1023) {
      const phase = midpoint > twice ? midpoint - 2n * twice : midpoint < -twice ? midpoint + 2n * twice : midpoint;
      return Number(phase) / Number(twice);
    }
    return reducedPhase(midpoint, twice, 2n * twice);
  };
}

// Radial samples are integers and angular samples are exact quarter-degrees.
// Reduce their own phases before the GPU interpolates the carrier channels.
export function buildSampledChirpCurve(request, reduce = createIntervalChirpPhase(request)) {
  const { start, step, samples, precision } = request;
  const unit = 1n << BigInt(precision);
  const tick = unit / BigInt(1 / step);
  return Float64Array.from({ length: samples }, (_, i) => {
    const coordinate = BigInt(start / step + i) * tick;
    const value = reduce(coordinate, coordinate, precision);
    if (value === null) throw new PolarChirpPrecisionError('Could not certify the sampled chirp within this grid’s precision budget.');
    return value;
  });
}
