import { binaryExponent, hasLargerMagnitude, scaleByPowerOfTwo, squaredMagnitudeDifference } from '../../math/binaryParts.js';

export function resolveThresholdParams(params = {}, dimensions = 1) {
  return {
    threshold: params.threshold ?? 0.5,
    absolute: params.absolute ?? true,
    invert: params.invert ?? false,
    outputHigh: dimensions === 2 ? 1 : (params.outputHigh ?? 1),
    outputLow: dimensions === 2 ? 0 : (params.outputLow ?? 0),
    mode: params.mode ?? 'binary',
    complexMode: params.complexMode ?? 'independent',
  };
}

export function thresholdsComponents({ complexMode = 'independent' }) {
  return complexMode === 'independent';
}

/** Validate at construction/edit boundaries, never inside a sample loop. */
export function validateThresholdParameters(params) {
  for (const key of ['threshold', 'outputHigh', 'outputLow']) {
    if (key in params && !Number.isFinite(params[key])) {
      throw new RangeError(`Threshold ${key} must be a finite number`);
    }
  }
  for (const key of ['absolute', 'invert']) {
    if (typeof params[key] !== 'boolean') throw new RangeError(`Threshold ${key} must be boolean`);
  }
  if (!['binary', 'tozero'].includes(params.mode)) throw new RangeError('Threshold mode must be binary or tozero');
  if (!['independent', 'magnitude'].includes(params.complexMode)) throw new RangeError('Threshold complexMode must be independent or magnitude');
}

export function updateThresholdParameters(previous, changes) {
  const next = { ...previous };
  for (const key of Object.keys(previous)) if (changes[key] !== undefined) next[key] = changes[key];
  validateThresholdParameters(next);
  return next;
}

// Hard thresholding needs only the sign of |z| − T. Bring T near one
// with a common power-of-two scale. Only components below T reach the
// squared comparison. If scaling down makes one subnormal, it cannot
// bridge even one representable step from the other component to T.
export function createMagnitudeThresholdTest(threshold) {
  const exponent = threshold > 0 ? Math.max(-1022, Math.min(1022, binaryExponent(threshold))) : 0;
  const scale = 2 ** -exponent;
  const limit = threshold * scale;
  const squaredLimit = threshold * threshold;
  const integerLimit = Number.isInteger(threshold) && Number.isSafeInteger(squaredLimit);
  let previousR, previousQ, previousAbove;
  return (real, imag) => {
    const a = Math.abs(real), b = Math.abs(imag);
    // Threshold and Wavelet Shrink have different missing-sample rules.
    if (Number.isNaN(a) || Number.isNaN(b)) return undefined;
    if (a >= threshold || b >= threshold) return true;
    if (a === 0 || b === 0) return false;
    if (a === previousR && b === previousQ) return previousAbove;

    // Each integer square is exact here. A sum above the safe integer
    // range necessarily exceeds the cutoff.
    const above = integerLimit && Number.isInteger(a) && Number.isInteger(b)
      ? a * a + b * b >= squaredLimit
      : !hasLargerMagnitude(limit, 0, a * scale, b * scale);
    previousR = a;
    previousQ = b;
    previousAbove = above;
    return above;
  };
}

// Return |z| − T for soft shrinkage. Near a boundary
// the rounded norm alone cannot distinguish either side from exact equality.
export function magnitudeThresholdResidual(real, imag, magnitude, threshold, previous) {
  const residual = magnitude - threshold;
  if (real === 0 || imag === 0 || threshold <= 0 ||
      !(Math.abs(residual) <= Math.max(Number.MIN_VALUE, 4 * Number.EPSILON * threshold))) {
    return residual;
  }

  // Integer Pythagorean triples are common in sampled data and teaching examples.
  const squared = real * real + imag * imag;
  const cutoffSquared = threshold * threshold;
  if (Number.isSafeInteger(real) && Number.isSafeInteger(imag) && Number.isSafeInteger(threshold) &&
      Number.isSafeInteger(squared) && Number.isSafeInteger(cutoffSquared)) {
    return (squared - cutoffSquared) / (magnitude + threshold);
  }

  if (previous && previous.real === real && previous.imag === imag && previous.threshold === threshold) {
    return previous.residual;
  }
  const exact = exactMagnitudeResidual(real, imag, magnitude, threshold);
  if (previous) {
    previous.real = real;
    previous.imag = imag;
    previous.threshold = threshold;
    previous.residual = exact;
  }
  return exact;
}

function exactMagnitudeResidual(real, imag, magnitude, threshold) {
  // Compute the sign of r²+i²−T² exactly for binary64 inputs. Rationalizing
  // the difference preserves small positive residues even when hypot rounds to T.
  const { coefficient: delta, shift } = squaredMagnitudeDifference(real, imag, threshold);
  if (delta === 0n) return 0;
  const absolute = delta < 0n ? -delta : delta;
  const trim = Math.max(0, absolute.toString(2).length - 64);
  const exponent = binaryExponent(threshold);
  const divisor = scaleByPowerOfTwo(magnitude, -exponent) + scaleByPowerOfTwo(threshold, -exponent);
  const excess = scaleByPowerOfTwo(Number(absolute >> BigInt(trim)) / divisor, shift + trim - exponent);
  // A negative difference smaller than one subnormal must still fail the cutoff.
  return delta < 0n ? -Math.max(Number.MIN_VALUE, excess) : excess;
}
