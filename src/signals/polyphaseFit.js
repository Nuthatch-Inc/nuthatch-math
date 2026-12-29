import { binary64Units, binary64UnitDivider } from '../math/binaryParts.js';
import { rateFilterTaps } from './generators/firFilter.js';
import { polyphasePlan } from './rateFit.js';
import { sampleInterpolated1D } from './sampleInterpolated1D.js';

// Store a single design (at most 81,921 doubles) across both channels.
// Reference gain is one here. Insertion gain P is applied during reduction.
let currentFactor, currentTaps;
function tapsFor(plan) {
  if (plan.factor !== currentFactor) {
    currentTaps = rateFilterTaps(plan.factor);
    currentFactor = plan.factor;
  }
  return currentTaps;
}

// Products of stored doubles are integer multiples of 2^-2148. Only
// recompute a phase when accumulation overflows, underflows or cancels.
// A sample outside these taps must never set their working scale.
const roundProductSum = binary64UnitDivider(1n << 1074n);
function exactPhase(samples, taps, first, last, index, up, fill) {
  let units = 0n;
  for (let k = first; k <= last; k++, index -= up) {
    if (taps[index] === 0) continue;
    const x = sampleInterpolated1D(samples, k, 'nearest', fill);
    if (x) units += binary64Units(x) * binary64Units(taps[index]);
  }
  return roundProductSum(units * BigInt(up));
}

// Evaluate only the nonzero source positions of the P-fold zero insertion,
// and only at the destination times jQ. Index the filter about its center
// to remove its delay. No P*N recording or phase matrix is materialized.
export function fitPolyphaseChannel(samples, length, centered, fillMode = 'zero') {
  const n = samples.length;
  const plan = polyphasePlan(n, length);
  if (!['zero', 'nearest', 'wrap', 'mirror'].includes(fillMode)) {
    throw new RangeError('Unsupported data fill mode.');
  }
  let constant = true;
  for (const sample of samples) {
    if (!Number.isFinite(sample)) throw new RangeError('Polyphase fit needs finite samples.');
    if (sample !== samples[0]) constant = false;
  }
  if (length === n) return Float64Array.from(samples);
  const result = new Float64Array(length);
  const { up, down, delay } = plan;
  // With no inserted zeros every output of a constant extension is
  // exactly the input constant, including the largest finite double.
  if (constant && (samples[0] === 0 || (up === 1 && fillMode !== 'zero'))) return result.fill(samples[0]);
  const taps = tapsFor(plan);
  const offset = centered ? Math.floor(n / 2) * up - Math.floor(length / 2) * down : 0;
  for (let j = 0; j < length; j++) {
    const time = j * down + offset;
    const first = Math.ceil((time - delay) / up);
    const last = Math.floor((time + delay) / up);
    if (constant && up === 1 && first >= 0 && last < n) {
      result[j] = samples[0];
      continue;
    }
    const index = delay + time - first * up;
    let sum = 0, correction = 0, largest = 0, tiny = false;
    for (let k = first, d = index; k <= last; k++, d -= up) {
      if (taps[d] === 0) continue;
      const x = k >= 0 && k < n ? samples[k] : sampleInterpolated1D(samples, k, 'nearest', fillMode);
      const product = x * taps[d];
      largest = Math.max(largest, Math.abs(product));
      if (x !== 0 && Math.abs(product) < 2 ** -1022) tiny = true;
      const total = sum + product;
      correction += Math.abs(sum) >= Math.abs(product) ? (sum - total) + product : (product - total) + sum;
      sum = total;
    }
    const accumulated = sum + correction;
    let value = accumulated * up;
    if (!Number.isFinite(value) || (tiny && Math.abs(accumulated) < 2 ** -970) ||
        Math.abs(accumulated) < largest * 2 ** -24) {
      value = exactPhase(samples, taps, first, last, index, up, fillMode);
    }
    if (!Number.isFinite(value)) throw new RangeError('Polyphase fit exceeds the finite sample range.');
    result[j] = value;
  }
  return result;
}
