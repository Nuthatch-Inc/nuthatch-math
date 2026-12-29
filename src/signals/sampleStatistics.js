import { additionResidual, binary64UnitDivider, binary64Units, splitHigh } from '../math/binaryParts.js';

// Numerical kernels for statistics of an observed finite set (denominator N).
// Callers keep their own samples. No bias correction or circular-phase statistics.
export class CompensatedSum {
  sum = 0;
  correction = 0;
  add(value) {
    const next = this.sum + value;
    const residual = additionResidual(this.sum, value, next);
    this.correction += residual;
    this.sum = next;
    return residual;
  }
  value() { return this.sum + this.correction; }
}

// Divide the two-part sum before rounding it to a sample. Scaling a normal
// result by a power of two preserves its significand, so most transform grids
// need only the native division. Reuse the integer divisor across prefixes.
function compensatedSumDivider(length) {
  const powerOfTwo = length === 2 ** Math.round(Math.log2(length));
  let exact;
  return (sum, correction, total) => {
    const quotient = total / length;
    if (correction === 0 || (powerOfTwo && Math.abs(quotient) > 2 ** -1022)) return quotient;
    const low = additionResidual(sum, correction, total);
    if (low === 0) return quotient;
    if (length <= 2 ** 26 && Math.abs(quotient) > 2 ** -960 && Math.abs(quotient) < 2 ** 970) {
      // Split the trial quotient so both pieces times the integer length are
      // exact. The high product is close enough to total for exact subtraction.
      const high = splitHigh(quotient);
      const remainder = (total - high * length) - (quotient - high) * length;
      const delta = (remainder + low) / length;
      // Enclose the rounding errors of the remaining subtraction, addition
      // and division. Only a correction straddling a midpoint needs integers.
      const margin = 8 * Number.EPSILON * ((Math.abs(remainder) + Math.abs(low)) / length)
        + Number.MIN_VALUE;
      const lower = quotient + (delta - margin);
      if (lower === quotient + (delta + margin)) return lower;
    }
    exact ??= binary64UnitDivider(length);
    return exact(binary64Units(sum) + binary64Units(correction));
  };
}

// Keep the rounding errors as separate terms, smallest first. Most signals
// only need this after a third scale survives an addition. Inputs are finite.
class ExpandedSum {
  parts = [];
  units = null;
  constructor(divisor) {
    this.divisor = divisor;
    this.dividePair = compensatedSumDivider(divisor);
  }
  add(value) {
    if (this.units !== null) {
      this.units += binary64Units(value);
      return;
    }
    const parts = this.parts;
    let kept = 0;
    for (let i = 0; i < parts.length; i++) {
      const other = parts[i];
      const sum = value + other;
      if (!Number.isFinite(sum)) {
        // Earlier terms have been folded into value and the kept residuals.
        this.units = binary64Units(value);
        for (let j = 0; j < kept; j++) this.units += binary64Units(parts[j]);
        for (let j = i; j < parts.length; j++) this.units += binary64Units(parts[j]);
        return;
      }
      const residual = additionResidual(value, other, sum);
      if (residual !== 0) parts[kept++] = residual;
      value = sum;
    }
    parts[kept] = value;
    if (parts.length !== kept + 1) parts.length = kept + 1;
  }
  exactUnits() {
    if (this.units !== null) return this.units;
    let units = 0n;
    for (const part of this.parts) units += binary64Units(part);
    return units;
  }
  exactValue() {
    this.divideExact ??= binary64UnitDivider(this.divisor);
    return this.divideExact(this.exactUnits());
  }
  value() {
    if (this.units !== null) return this.exactValue();
    const parts = this.parts, last = parts.length - 1;
    if (last < 0) return 0;
    if (last === 0) return parts[0] / this.divisor;
    const high = parts[last], low = parts[last - 1];
    if (last === 1) {
      const total = high + low;
      return Number.isFinite(total) ? this.dividePair(high, low, total) : this.exactValue();
    }

    // Bound all remaining terms, allowing for rounding in both endpoints.
    // If both ends round to the same sample, no integer conversion is needed.
    let tail = 0;
    for (let i = 0; i < last - 1; i++) tail += Math.abs(parts[i]);
    const margin = 2 * tail + 2 * Number.EPSILON * Math.abs(low);
    const lower = low - margin, upper = low + margin;
    const a = high + lower, b = high + upper;
    if (Number.isFinite(a) && Number.isFinite(b)) {
      const lowEnd = this.dividePair(high, lower, a);
      const highEnd = this.dividePair(high, upper, b);
      if (Object.is(lowEnd, highEnd)) return lowEnd;
    }
    return this.exactValue();
  }
}

// Add finite samples exactly and round only when reading the result. Divide
// the sum before rounding for means and normalized prefixes. Two components
// usually suffice, even for many overlapping windows.
export class SampleSum {
  sum = 0;
  correction = 0;
  expanded = null;
  divide = null;
  constructor(divisor = 1) {
    this.divisor = divisor;
  }
  add(value) {
    if (!Number.isFinite(value)) {
      this.sum = NaN;
      this.correction = 0;
      this.expanded = null;
      return;
    }
    if (value === 0) return;
    if (this.expanded) {
      this.expanded.add(value);
      return;
    }
    const next = this.sum + value;
    const residual = additionResidual(this.sum, value, next);
    const adjusted = this.correction + residual;
    if (Number.isFinite(next + adjusted) &&
        (residual === 0 || additionResidual(this.correction, residual, adjusted) === 0)) {
      this.sum = next;
      this.correction = adjusted;
      return;
    }
    if (Number.isNaN(this.sum)) return;
    // The old pair still holds the exact sum before this addition.
    this.expanded = new ExpandedSum(this.divisor);
    this.expanded.add(this.sum);
    this.expanded.add(this.correction);
    this.expanded.add(value);
  }
  // Read a finite sum before rounding, in units of Number.MIN_VALUE.
  exactUnits() {
    return this.expanded ? this.expanded.exactUnits() : binary64Units(this.sum) + binary64Units(this.correction);
  }
  value() {
    if (this.expanded) return this.expanded.value();
    const total = this.sum + this.correction;
    if (this.divisor === 1 || this.correction === 0) return total / this.divisor;
    this.divide ??= compensatedSumDivider(this.divisor);
    return this.divide(this.sum, this.correction, total);
  }
}

export function sampleMean(values) {
  if (!values?.length) return 0;
  const first = values[0];
  let same = 1;
  while (same < values.length && values[same] === first) same++;
  if (same === values.length) return Number.isFinite(first) ? first : NaN;
  const total = new SampleSum(values.length);
  for (let i = 0; i < values.length; i++) total.add(values[i]);
  return total.value();
}

function sampleRangeAndMean(values, center) {
  let min = Infinity, max = -Infinity;
  const total = center === null ? new SampleSum(values.length) : null;
  for (let i = 0; i < values.length; i++) {
    const value = values[i];
    if (value < min) min = value;
    if (value > max) max = value;
    if (total) total.add(value);
  }
  const mean = center ?? (min === max && Number.isFinite(min) && !Number.isNaN(total.sum)
    ? min : total.value());
  return { min, max, mean, count: values.length };
}

/** Lightweight column summary using the same compensated mean as moments. */
export function sampleSummary(values) {
  return values?.length ? sampleRangeAndMean(values, null) : null;
}

export function sampleMoments(values, { higher = false, center = null } = {}) {
  if (!values?.length) return {mean:0,variance:0,stdev:0,skewness:0,kurtosis:0,min:0,max:0};
  const { min, max, mean } = sampleRangeAndMean(values, center);
  if (min === mean && max === mean) {
    return { mean, min, max, variance: 0, stdev: 0, skewness: 0, kurtosis: 0 };
  }

  // Subtract before normalizing to retain the spacing between nearby floats.
  // Pre-halve only when opposite finite endpoints overflow the subtraction.
  const extent = Math.max(max - mean, mean - min);
  const factor = Number.isFinite(extent) ? 1 : 0.5;
  const anchor = mean * factor;
  const divisor = factor === 1 ? extent : Math.max(max * factor - anchor, anchor - min * factor);
  let offset = 0;
  if (center === null && (extent <= Math.abs(mean) || extent < 2 ** -1022)) {
    // The exact mean can be between adjacent representable values. Recover
    // its fraction of the spread, including when the mean itself underflows.
    const residual = new CompensatedSum();
    for (const value of values) residual.add((value - mean) / divisor);
    offset = residual.value() / values.length;
  }

  const second = new CompensatedSum();
  const third = higher ? new CompensatedSum() : null, fourth = higher ? new CompensatedSum() : null;
  for (const value of values) {
    const delta = (value * factor - anchor) / divisor - offset;
    const square = delta * delta;
    second.add(square);
    if (higher) { third.add(square * delta); fourth.add(square * square); }
  }
  const v = second.value() / values.length, sd = Math.sqrt(v);
  return { mean, variance: ((v * divisor) * divisor) / (factor * factor), stdev: (sd * divisor) / factor, min, max,
    skewness: higher && v > 0 ? (third.value() / values.length) / v / sd : 0,
    kurtosis: higher && v > 0 ? (fourth.value() / values.length) / v / v - 3 : 0 };
}

export function sampleMedian(values) {
  if (!values?.length) return 0;
  // Numeric typed-array sort avoids boxing every sample and invoking a
  // comparator for every comparison. The input remains in acquisition order.
  const sorted = new Float64Array(values).sort();
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2) return sorted[middle];
  const lower = sorted[middle - 1], upper = sorted[middle];
  const sum = lower + upper;
  // Halving first is exact for the large finite values whose sum overflows.
  return Number.isFinite(sum) ? sum / 2 : lower / 2 + upper / 2;
}
