import { Normalize2DOp } from '../unary/Normalize2DOp.js';

const peakNormalizer = new Normalize2DOp({ mode: 'peak' });

/** Share the canonical current-frame peak reduction with normalization callers. */
export function logMagnitudePeak2D(input) {
  const value = peakNormalizer.getLogDivisor(input);
  if (value === null || !Number.isFinite(value)) {
    throw new Error('Display mapping requires a valid finite GPU peak reduction.');
  }
  return value;
}
