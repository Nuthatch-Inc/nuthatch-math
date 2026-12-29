import { binaryParts, divideBinary64Units } from '../../math/binaryParts.js';
export { binaryParts };

const MAX_SAFE_ROOT = Math.floor(Math.sqrt(Number.MAX_SAFE_INTEGER));

// Raise the integer numerator modulo twice the powered denominator. Squaring
// takes at most ten iterations for the supported exponents 1…1000.
export function modularPower(numerator, exponent, period) {
  let base = BigInt(numerator) % period;
  let result = 1n;
  while (exponent > 0) {
    if (exponent % 2) result = result * base % period;
    exponent = Math.floor(exponent / 2);
    if (exponent) base = base * base % period;
  }
  return result;
}

export function reducedPhase(residue, poweredDenominator, period) {
  if (residue > poweredDenominator) residue -= period;
  if (residue < -poweredDenominator) residue += period;
  if (residue === 0n) return 0;
  // If both integers fit, the division itself supplies the binary64 rounding.
  if (poweredDenominator <= 1n << 53n) return Number(residue) / Number(poweredDenominator);
  const ticks = Number((residue << 64n) / poweredDenominator);
  // A fixed number of fractional bits can erase a very weak component.
  // For a short significand, round the fraction at its own exponent.
  return Math.abs(ticks) >= 2 ** 52
    ? ticks * 2 ** -64
    : divideBinary64Units(residue << 1074n, poweredDenominator);
}

// A common binary scale encodes ordinary decimal controls exactly as stored.
// With parameters in the authored range and a safe integer x, the numerator
// uses under 120 bits, so even a 64th power fits in 7,680 bits.
const DECIMAL_SHIFT = 64n;
const DECIMAL_SCALE = 2 ** Number(DECIMAL_SHIFT);

// Polar frames revisit the same integer radii and angles many times. A 1D
// integer grid visits each coordinate once and never allocates this cache.
function cacheMixedIntegerPhases(phaseAt) {
  let mixed = false, phases;
  return x => {
    if (!Number.isSafeInteger(x)) {
      mixed = true;
      return phaseAt(x);
    }
    if (!mixed) return phaseAt(x);
    phases ??= new Map();
    const cached = phases.get(x);
    if (cached !== undefined) return cached;
    const phase = phaseAt(x);
    if (phases.size < 512) phases.set(x, phase);
    return phase;
  };
}

function decimalGridPhase(center, width, exponent, smallPowerLimit, binaryWidth) {
  let sampleStep, scaledCenter, power, poweredDenominator, period;
  function exactAt(x) {
    if (poweredDenominator === undefined) {
      scaledCenter = BigInt(center * DECIMAL_SCALE);
      const scaledWidth = BigInt(Math.abs(width) * DECIMAL_SCALE);
      // Cancel the common power of two in (step*x - center)/width once.
      // Otherwise both integer powers carry the same trailing zero bits.
      sampleStep = 1n << DECIMAL_SHIFT;
      const components = sampleStep | scaledCenter | scaledWidth;
      const common = components & -components;
      sampleStep /= common;
      scaledCenter /= common;
      power = BigInt(exponent);
      poweredDenominator = (scaledWidth / common) ** power;
      period = 2n * poweredDenominator;
    }
    const difference = BigInt(x) * sampleStep - scaledCenter;
    const numerator = width < 0 ? -difference : difference;
    return reducedPhase(numerator ** power % period, poweredDenominator, period);
  }
  return cacheMixedIntegerPhases(x => {
    const difference = x - center;
    const z = difference / width;
    if (binaryWidth && Number.isInteger(z) && exactDifference(x, center, difference)) return z % 2;
    if (Number.isSafeInteger(x) && Math.abs(z) > smallPowerLimit) return exactAt(x);
    return z ** exponent;
  });
}

// FastTwoSum residual for subtraction, with the larger magnitude first.
function exactDifference(x, center, difference) {
  return Math.abs(x) >= Math.abs(center) ? difference - x === -center : difference + center === x;
}

export function integerGridScale(center, width, exponent) {
  if (Number.isSafeInteger(center) && Number.isSafeInteger(width)) return 1;
  if (Number.isSafeInteger(2 * center) && Number.isSafeInteger(2 * width)) return 2;
  // Smaller exponents already use the stored-binary decimal path. Extend high
  // powers only for exact quarter/eighth controls with a small denominator:
  // even at n=1000, the modulus fits in 4002 bits.
  if (exponent > 16) {
    for (const scale of [4, 8]) {
      const denominator = Math.abs(width) * scale;
      if (denominator <= 16 && Number.isInteger(denominator) && Number.isSafeInteger(center * scale)) return scale;
    }
  }
  return 0;
}

export function needsHighPowerChirpReduction({ center = 0, width = 1, exponent = 2 }) {
  return Number.isInteger(exponent) && exponent > 64 && exponent <= 1000 &&
    Number.isFinite(center) && Number.isFinite(width) && width !== 0 &&
    !integerGridScale(center, width, exponent);
}

function highPowerGridPhase(center, width, exponent) {
  const c = binaryParts(center), w = binaryParts(Math.abs(width));
  const binaryWidth = w.coefficient === 1n;
  const shift = Math.min(0, c.shift, w.shift);
  const step = 1n << BigInt(-shift), offset = c.coefficient << BigInt(c.shift - shift);
  const denominator = w.coefficient << BigInt(w.shift - shift);
  const power = BigInt(exponent);
  let den, period;
  return x => {
    if (!Number.isSafeInteger(x)) {
      const difference = x - center, z = difference / width;
      if (binaryWidth && Number.isInteger(z) && exactDifference(x, center, difference)) return z % 2;
      return z ** exponent;
    }
    const delta = BigInt(x) * step - offset;
    const numerator = width < 0 ? -delta : delta;
    if (numerator % denominator === 0n) return Number((numerator / denominator) % 2n);
    den ??= denominator ** power;
    period ??= 2n * den;
    return reducedPhase(numerator ** power % period, den, period);
  };
}

// Return the polynomial phase in units of π. Create one evaluator per sample
// buffer so a rational grid shares its denominator across the whole frame.
export function createChirpPhase({ center, width, exponent }, samplingDomain) {
  if (samplingDomain?.phaseAt) return samplingDomain.phaseAt;
  const scale = integerGridScale(center, width, exponent);
  if (samplingDomain !== 'image' && needsHighPowerChirpReduction({ center, width, exponent })) {
    return highPowerGridPhase(center, width, exponent);
  }
  const scaledCenter = center * scale;
  const denominator = Math.abs(width) * scale;
  const widthSign = Math.sign(width);
  const binaryWidth = Math.abs(width) === 2 ** Math.floor(Math.log2(Math.abs(width)));
  // A rounding error of order ε in z perturbs zⁿ by order n |z|ⁿ ε.
  // Keep this factor below 4096 on the ordinary floating-point path.
  const smallPowerLimit = (4096 / exponent) ** (1 / exponent);
  let poweredDenominator, period;
  // A 1D editor evaluates one line. Image axes also supply per-pixel polar
  // buffers, which retain their existing bounded decimal reduction.
  if (!scale && exponent <= 64 && (exponent <= 16 || samplingDomain !== 'image')
      && Math.abs(center) <= 1000 && Math.abs(width) <= 1000
      && Number.isInteger(center * DECIMAL_SCALE) && Number.isInteger(width * DECIMAL_SCALE)) {
    return decimalGridPhase(center, width, exponent, smallPowerLimit, binaryWidth);
  }

  const phaseAt = x => {
    const difference = x - center;
    if (difference === 0) return 0;
    const z = difference / width;
    if (scale && Number.isSafeInteger(x)) {
      const numerator = (scale * x - scaledCenter) * widthSign;
      if (Number.isSafeInteger(numerator)) {
        // An integer raised to any positive integer power retains its parity.
        if (numerator % denominator === 0) return (numerator / denominator) % 2;
        // Keep the common linear and quadratic cases in exact integer
        // arithmetic while the numerator and denominator fit in binary64.
        if (exponent === 1) return (numerator % (2 * denominator)) / denominator;
        if (exponent === 2 && Math.max(Math.abs(numerator), denominator) <= MAX_SAFE_ROOT) {
          const square = denominator * denominator;
          return ((numerator * numerator) % (2 * square)) / square;
        }
        if (Math.abs(z) <= smallPowerLimit) return (z ** exponent) % 2;
        if (poweredDenominator === undefined) {
          poweredDenominator = BigInt(denominator) ** BigInt(exponent);
          period = 2n * poweredDenominator;
        }
        return reducedPhase(modularPower(numerator, exponent, period), poweredDenominator, period);
      }
    }
    // A power-of-two width scales the binary significand exactly. FastTwoSum's
    // residual test checks the subtraction before using parity off the grid.
    if (binaryWidth && Number.isInteger(z)) {
      if (exactDifference(x, center, difference)) return z % 2;
    }
    return z ** exponent;
  };
  return scale > 2 ? cacheMixedIntegerPhases(phaseAt) : phaseAt;
}
