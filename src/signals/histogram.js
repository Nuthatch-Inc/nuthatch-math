import { binary64Units, binaryExponent, scaleByPowerOfTwo } from '../math/binaryParts.js';
import { interpolateRange } from './plotRangeGeometry.js';
import { CompensatedSum, sampleMean, sampleMedian, sampleMoments } from './sampleStatistics.js';
import { originReadbackRow } from './coordinateOrder2D.js';

/**
 * Histogram utility functions for signal analysis
 *
 * Provides functions for computing histogram bins and statistical measures.
 * These are shared between InteractiveNoisePlot and HistogramView.
 */

// First binary64 at or above (numerator / denominator) * 2^unitExponent.
// Rounding upward makes comparison with this edge exactly half-open.
function upperCut(numerator, denominator, unitExponent) {
  const ceilDivide = (a, b) => a > 0n ? (a + b - 1n) / b : a / b;
  const units = ceilDivide(numerator, denominator);
  const bits = (units < 0n ? -units : units).toString(2).length;
  const shift = Math.max(0, bits - 53);
  return Number(ceilDivide(units, 1n << BigInt(shift))) * 2 ** (unitExponent + shift);
}

function intervalWidth(lower, upper, count) {
  const span = upper - lower;
  return Number.isFinite(span) ? span / count : (upper / 2 - lower / 2) / (count / 2);
}

function exactContinuousEdge(bounds) {
  const { binMin: lower, binMax: upper, actualBins: count } = bounds;
  // Most samples are far from an edge. Build exact cuts only when a value
  // actually approaches one, and reuse each cut for later samples.
  let origin, span, cached;
  return ordinal => {
    if (!cached) {
      cached = [];
      origin = binary64Units(lower);
      span = binary64Units(upper) - origin;
    }
    if (cached[ordinal] !== undefined) return cached[ordinal];
    const n = BigInt(count);
    return cached[ordinal] = upperCut(origin * n + BigInt(ordinal) * span, n, -1074);
  };
}

function continuousHistogramBounds(binMin, binMax, actualBins) {
  const span = binMax - binMin, binWidth = intervalWidth(binMin, binMax, actualBins);
  const bounds = { binMin, binMax, binWidth, actualBins };
  if (actualBins > 1 && binMin < binMax && (!Number.isFinite(span) || binWidth < 2 ** -1022)) {
    const edgeAt = exactContinuousEdge(bounds);
    bounds.cuts = Array.from({ length: actualBins - 1 }, (_, i) => edgeAt(i + 1));
  }
  return bounds;
}

function wideIntegerBounds(first, last, nbins) {
  // The inclusive number of integer outcomes and its half-integer boundaries
  // can exceed the precision or range of a double. Group the actual integers.
  const start = BigInt(first), outcomes = BigInt(last) - start + 1n;
  const n = BigInt(nbins), width = (outcomes + n - 1n) / n;
  const actualBins = Number((outcomes + width - 1n) / width);
  const binMin = first - 0.5, binMax = Number(start + BigInt(actualBins) * width) - 0.5;
  const cuts = Array.from({ length: actualBins - 1 }, (_, i) =>
    upperCut(2n * (start + BigInt(i + 1) * width) - 1n, 1n, -1));
  return { binMin, binMax, binWidth: Number(width), actualBins, cuts };
}

/**
 * Calculate histogram bin parameters for a given set of values
 * @param {number[]} values - Array of sample values
 * @param {number} nbins - Requested number of bins
 * @param {boolean} isDiscrete - Whether the distribution produces discrete (integer) values
 * @returns {{ binMin: number, binMax: number, binWidth: number, actualBins: number }}
 */
export function calculateHistogramBins(values, nbins, isDiscrete = false) {
  if (!values || values.length === 0) {
    return { binMin: 0, binMax: 1, binWidth: 1, actualBins: 1 };
  }

  let vMin = values[0], vMax = values[0];
  for (let i = 1; i < values.length; i++) {
    if (values[i] < vMin) vMin = values[i];
    if (values[i] > vMax) vMax = values[i];
  }

  let binMin, binMax, binWidth, actualBins;

  if (isDiscrete) {
    // Half-integer edges center integer outcomes. Include BOTH endpoint values;
    // using max-min used to merge the largest outcome into its preceding bin.
    const first = Math.floor(vMin), last = Math.ceil(vMax);
    const outcomes = last - first + 1;
    if (Math.max(Math.abs(first), Math.abs(last)) >= 2 ** 52) {
      return wideIntegerBounds(first, last, nbins);
    }
    binWidth = Math.max(1, Math.ceil(outcomes / nbins));
    actualBins = Math.max(1, Math.ceil(outcomes / binWidth));
    binMin = first - 0.5;
    binMax = binMin + actualBins * binWidth;
  } else {
    // Handle edge case: all values are identical
    // Center a single bin around the constant value with a sensible width
    const isConstant = vMin === vMax;
    if (isConstant) {
      const center = vMin;
      // Pad by a relative width; only exact zero needs an absolute reference.
      const halfWidth = center !== 0 ? Math.max(Math.abs(center) * 0.1, Number.MIN_VALUE) : 0.5;
      binMin = Math.max(-Number.MAX_VALUE, center - halfWidth);
      binMax = Math.min(Number.MAX_VALUE, center + halfWidth);
      binWidth = (binMax - binMin);
      actualBins = 1; // Only one bin needed since all values are identical
    } else {
      return continuousHistogramBounds(vMin, vMax, nbins);
    }
  }

  return { binMin, binMax, binWidth, actualBins };
}

/** Select the first bin whose upper edge strictly exceeds the value. */
function indexFromCuts(value, cuts) {
  let lo = 0, hi = cuts.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (value < cuts[mid]) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/** Shared half-open interval selection; include the final upper edge.
 * Fixed-range callers deliberately clamp values outside their displayed range.
 */
export function histogramBinIndex(value, lower, width, count) {
  return Math.min(count - 1, Math.max(0, Math.floor((value - lower) / width)));
}

function indexWithBoundary(value, lower, width, count, edgeAt) {
  const position = (value - lower) / width;
  // Account for rounding the span, width, offset and quotient. Bias the
  // estimate upward by their error bound, then check only its lower edge.
  const tolerance = 4 * Number.EPSILON * count;
  const candidate = Math.floor(position + tolerance);
  if (candidate <= 0) return 0;
  if (candidate >= count) return count - 1;
  if (position - candidate > tolerance) return candidate;
  return value < edgeAt(candidate) ? candidate - 1 : candidate;
}

export function indexInHistogram(value, bounds) {
  if (bounds.actualBins === 1) return 0;
  if (bounds.cuts) return indexFromCuts(value, bounds.cuts);
  if (bounds.binMax > bounds.binMin) {
    return indexWithBoundary(value, bounds.binMin, bounds.binWidth, bounds.actualBins, exactContinuousEdge(bounds));
  }
  return histogramBinIndex(value, bounds.binMin, bounds.binWidth, bounds.actualBins);
}

// A density image looks up two coordinates per point, often millions of
// times. Materialize its lower edges once for a single comparison per axis.
export function densityBinAxis(lower, upper, count) {
  const bounds = continuousHistogramBounds(lower, upper, count);
  const edges = new Float64Array(count);
  edges[0] = -Infinity; // The fixed-range display clips outlying points.
  const edgeAt = exactContinuousEdge(bounds);
  for (let i = 1; i < count; i++) edges[i] = bounds.cuts ? bounds.cuts[i - 1] : edgeAt(i);
  return { lower, edges, inverseWidth: count === 1 || bounds.cuts ? 0 : 1 / bounds.binWidth,
    tolerance: 4 * Number.EPSILON * count, last: count - 1 };
}

export function densityBinIndex(value, axis) {
  if (!axis.inverseWidth) return Number.isNaN(value) ? NaN : indexFromCuts(value, axis.edges) - 1;
  return ordinaryDensityBinIndex(value, axis);
}

export function ordinaryDensityBinIndex(value, axis) {
  const candidate = Math.min(axis.last, Math.max(0,
    Math.floor((value - axis.lower) * axis.inverseWidth + axis.tolerance)));
  return candidate - Number(value < axis.edges[candidate]);
}

/** Probability-density height: integral over equal-width bins is one. */
export function histogramDensity(count, samples, width) {
  return samples > 0 && count > 0 ? (count / samples) / Math.abs(width) : 0;
}

/** Preserve a transformed width that was too small or large to store on the base grid. */
export function displayedHistogramBounds({bins, offset, scale}) {
  const first = offset + scale * bins.binMin, last = offset + scale * bins.binMax;
  const binMin = Math.min(first, last), binMax = Math.max(first, last);
  const scaledWidth = Math.abs(scale) * bins.binWidth;
  const binWidth = binMax > binMin && (bins.binWidth < 2 ** -1022 || !Number.isFinite(bins.binWidth))
    ? intervalWidth(binMin, binMax, bins.actualBins) : scaledWidth;
  return { binMin, binMax, binWidth, actualBins: bins.actualBins };
}

/** Density after an affine display transform. A rounded zero bin width can
 * still describe a finite density after scaling or for a rare observation. */
export function displayedBinDensity(count, bins, scale) {
  if (!count || !bins.numSamples) return 0;
  const width = Math.abs(scale) * bins.binWidth;
  if (width >= 2 ** -1022 && Number.isFinite(width)
      && bins.binWidth >= 2 ** -1022 && Number.isFinite(bins.binWidth)) {
    return histogramDensity(count, bins.numSamples, width);
  }

  // Recover the width from both bounds whenever the scalar has lost precision.
  let span = bins.binMax - bins.binMin;
  let mass = count / bins.numSamples * bins.actualBins;
  if (!Number.isFinite(span)) {
    span = bins.binMax / 2 - bins.binMin / 2;
    mass /= 2;
  } else if (span === 0) {
    span = bins.binWidth; // Rounded coincident edges of a single wide integer.
    mass = count / bins.numSamples;
  }
  if (span === 0) return Infinity;
  // Keep the product of span and scale in range before the final division.
  const a = binaryExponent(span), b = binaryExponent(Math.abs(scale));
  const mantissa = mass / ((span / 2 ** a) * (Math.abs(scale) / 2 ** b));
  return scaleByPowerOfTwo(mantissa, -a - b);
}

/** Count with the original interval endpoints when available. The numeric
 * form also accepts callers that specify an explicit bin width and optional cuts. */
export function countHistogramBins(values, boundsOrMin, width, count, cuts) {
  const bounds = typeof boundsOrMin === 'object' ? boundsOrMin
    : { binMin: boundsOrMin, binWidth: width, actualBins: count, cuts };
  const counts = new Array(bounds.actualBins).fill(0);
  if (!values?.length) return counts;
  if (bounds.actualBins === 1) return [values.length];
  const { binMin, binWidth, actualBins } = bounds;
  if (bounds.cuts) {
    for (let i = 0; i < values.length; i++) counts[indexFromCuts(values[i], bounds.cuts)]++;
  } else if (values.length >= 2048 * actualBins && binWidth >= 2 ** -1022 &&
      Number.isFinite(binWidth) && (bounds.binMax - binMin) / actualBins === binWidth) {
    // Large images amortize the exact edges used by density plots. Keep
    // explicit widths and subnormal intervals on their original paths.
    const axis = densityBinAxis(binMin, bounds.binMax, actualBins);
    for (let i = 0; i < values.length; i++) counts[ordinaryDensityBinIndex(values[i], axis)]++;
  } else if (bounds.binMax > binMin) {
    const edgeAt = exactContinuousEdge(bounds);
    for (let i = 0; i < values.length; i++) counts[indexWithBoundary(values[i], binMin, binWidth, actualBins, edgeAt)]++;
  } else {
    for (let i = 0; i < values.length; i++) counts[histogramBinIndex(values[i], binMin, binWidth, actualBins)]++;
  }
  return counts;
}

/**
 * Compute histogram data including bin centers and counts
 * @param {number[]} values - Array of sample values
 * @param {number} nbins - Requested number of bins
 * @param {boolean} isDiscrete - Whether the distribution produces discrete (integer) values
 * @param {{ binMin?: number, binMax?: number }} [fixedRange] - Optional fixed bin range (for synchronized histograms)
 * @returns {{ binCenters: number[], counts: number[], binMin: number, binMax: number, binWidth: number }}
 */
export function computeHistogram(values, nbins, isDiscrete = false, fixedRange = null) {
  return histogramFromFiniteSamples(values, finiteHistogramSamples(values), nbins, isDiscrete, fixedRange);
}

// Preserve array ownership for ordinary data. A singularity only removes that
// observation from this channel's histogram and its accompanying statistics.
export function finiteHistogramSamples(values) {
  for (let i = 0; i < (values?.length ?? 0); i++) {
    if (!Number.isFinite(values[i])) return values.filter(Number.isFinite);
  }
  return values;
}

export function histogramFromFiniteSamples(original, values, nbins, isDiscrete, fixedRange) {
  const bounds = fixedRange?.binMin !== undefined && fixedRange?.binMax !== undefined
    ? continuousHistogramBounds(fixedRange.binMin, fixedRange.binMax, nbins)
    : calculateHistogramBins(values, nbins, isDiscrete);
  const { binMin, binMax, binWidth, actualBins } = bounds;
  const counts = countHistogramBins(values, bounds);

  // Compute bin centers for plotting
  const binCenters = new Array(actualBins);
  for (let i = 0; i < actualBins; i++) {
    binCenters[i] = interpolateRange(binMin, binMax, (i + 0.5) / actualBins);
  }

  const histogram = { binCenters, counts, binMin, binMax, binWidth, actualBins };
  if (original !== values) {
    histogram.finiteSamples = values;
    histogram.omittedCount = original.length - values.length;
  }
  return histogram;
}

/** Comparable channels share value intervals, not merely bin indices. */
export function computeSharedHistograms(channels, nbins) {
  let binMin = Infinity, binMax = -Infinity;
  const finite = channels.map(finiteHistogramSamples);
  for (const values of finite) {
    if (!values?.length) continue;
    const bounds = calculateHistogramBins(values, nbins);
    binMin = Math.min(binMin, bounds.binMin);
    binMax = Math.max(binMax, bounds.binMax);
  }
  if (binMin === Infinity) { binMin = 0; binMax = 1; }
  return channels.map((values, i) => values == null ? null
    : histogramFromFiniteSamples(values, finite[i], nbins, false, { binMin, binMax }));
}

/**
 * Statistical functions for signal analysis
 */

/**
 * Calculate the mean (average) of an array
 * @param {number[]} values
 * @returns {number}
 */
export const mean = sampleMean;
export const median = sampleMedian;

/** Population variance about the mean (or an explicitly supplied center). */
export function variance(values, meanValue = null) {
  return sampleMoments(values, {center:meanValue}).variance;
}
/** SD is calculated before squaring so representable SD survives variance overflow. */
export function stdev(values, meanValue = null) {
  return sampleMoments(values, {center:meanValue}).stdev;
}
/** Unadjusted standardized third moment; zero is the constant/empty display convention. */
export function skewness(values) { return sampleMoments(values, {higher:true}).skewness; }
/** Population excess kurtosis (fourth standardized moment minus three). */
export function kurtosis(values) { return sampleMoments(values, {higher:true}).kurtosis; }

/**
 * Calculate min value
 * @param {number[]} values
 * @returns {number}
 */
export function min(values) {
  if (!values || values.length === 0) return 0;
  let result = values[0];
  for (let i = 1; i < values.length; i++) {
    if (values[i] < result) result = values[i];
  }
  return result;
}

/**
 * Calculate max value
 * @param {number[]} values
 * @returns {number}
 */
export function max(values) {
  if (!values || values.length === 0) return 0;
  let result = values[0];
  for (let i = 1; i < values.length; i++) {
    if (values[i] > result) result = values[i];
  }
  return result;
}

/**
 * Compute compact-view statistics without sorting or copying the samples.
 * @param {number[]} values
 * @returns {{ mean: number, variance: number, stdev: number }}
 */
export function computeBasicStatistics(values) {
  const {mean,variance,stdev}=sampleMoments(values);
  return {mean,variance,stdev};
}

// Values here are the original nonnegative weights in sample order. The
// histogram's bin counts and displayed axis ranges have no spatial meaning.
// 2D histograms hold GPU readback rows (bottom first), including in Image mode.
function weightedPositions(values, { width, height, zeroCentered, yAxisMode }, { min, max }) {
  const image = height !== undefined;
  const rows = image ? height : 1;
  if (!Number.isInteger(width) || width <= 0 || !Number.isInteger(rows) || rows <= 0
    || width * rows !== values.length || typeof zeroCentered !== 'boolean'
    || (image && yAxisMode !== 'math' && yAxisMode !== 'image')
    || min < 0 || !(max > 0) || !Number.isFinite(max)) return null;

  const x0 = zeroCentered ? Math.floor(width / 2) : 0;
  const y0 = image ? originReadbackRow(rows, zeroCentered, yAxisMode) : 0;
  const direction = yAxisMode === 'image' ? -1 : 1;
  // Scale by a common power of two to preserve even subnormal weights.
  // A 128-bit margin below the leading weight keeps small contributions
  // representable through multiplication by the grid coordinates.
  const scale = 2 ** Math.min(1023, 128 - binaryExponent(max));
  const mass = new CompensatedSum(), xSum = new CompensatedSum(), ySum = new CompensatedSum();
  for (let r = 0, i = 0; r < rows; r++) {
    const y = (r - y0) * direction;
    for (let x = -x0; x < width - x0; x++, i++) {
      const w = values[i] * scale;
      if (!Number.isFinite(w)) return null;
      if (!w) continue;
      mass.add(w);
      xSum.add(x * w);
      if (image) ySum.add(y * w);
    }
  }
  const total = mass.value();
  // Center at the nearest grid point, then keep the fractional offset.
  // For integer positions the squared offset is at most the variance.
  // This avoids subtracting two large raw moments for a narrow far-off spot.
  const ax = Math.round(xSum.value() / total), ay = Math.round(ySum.value() / total);
  const dx = new CompensatedSum(), dy = new CompensatedSum();
  const xx = new CompensatedSum(), yy = new CompensatedSum(), xy = new CompensatedSum();
  for (let r = 0, i = 0; r < rows; r++) {
    const y = (r - y0) * direction - ay;
    for (let x = -x0 - ax; x < width - x0 - ax; x++, i++) {
      const w = values[i] * scale;
      if (!w) continue;
      dx.add(x * w);
      xx.add(x * x * w);
      if (image) {
        dy.add(y * w);
        yy.add(y * y * w);
        xy.add(x * y * w);
      }
    }
  }
  const ux = dx.value() / total, uy = dy.value() / total;
  const positions = { mass: total / scale, x: ax + ux, varianceX: xx.value() / total - ux * ux };
  if (image) {
    positions.y = ay + uy;
    positions.varianceY = yy.value() / total - uy * uy;
    positions.covariance = xy.value() / total - ux * uy;
  }
  return positions;
}

/** Full amplitude statistics plus optional weighted sample coordinates. */
export function computeStatistics(values, positionGrid) {
  const stats = { ...sampleMoments(values, { higher: true }), median: sampleMedian(values) };
  if (positionGrid) stats.positions = weightedPositions(values, positionGrid, stats);
  return stats;
}

/** Contrast of the sampled intensity extrema, independent of histogram bins. */
export function michelsonContrast({ min, max }) {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || min > max || max <= 0) return null;
  // Subtract first to retain adjacent levels. Halve only when necessary,
  // since a valid minimum can be the smallest positive subnormal.
  const sum = max + min;
  return Number.isFinite(sum) ? (max - min) / sum : ((max - min) / 2) / (max / 2 + min / 2);
}

/** Resolve a display-only affine transform, including its constant limit. */
export function resolveHistogramDisplay(bins, transform) {
  const offset = transform?.offset ?? 0, scale = transform?.scale ?? 1;
  if (scale !== 0) return { bins, offset, scale };
  // All samples coincide at offset. Use the same finite display bin as a
  // constant signal instead of drawing many zero-width bars or infinite density.
  const bounds = calculateHistogramBins([offset], 1);
  return { bins: { ...bounds, counts: [bins.numSamples], numSamples: bins.numSamples }, offset: 0, scale: 1 };
}
