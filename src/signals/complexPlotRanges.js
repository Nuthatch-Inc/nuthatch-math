import { paddedPlotRange } from './paddedPlotRange.js';

/** Full finite extrema, only for presentation. Never classify signal channels. */
export function finitePlotRange(values, { includeCount = false, float32 = false, includeSupport = false } = {}) {
  if (!values?.length) return null;
  let min = Infinity, max = -Infinity, omitted = 0, support = 0;
  // Multi-megapixel rows can arrive as either Float32 or Float64. Index
  // the buffer directly to keep this scan cheap for both element types.
  for (let i = 0; i < values.length; i++) {
    const value = values[i];
    if (Number.isFinite(float32 ? Math.fround(value) : value)) {
      min = Math.min(min, value); max = Math.max(max, value);
      if (includeSupport && value !== 0) support++;
    } else omitted++;
  }
  if (!Number.isFinite(min)) return null;
  const range = { min, max };
  if (includeCount) range.count = values.length - omitted;
  if (includeSupport) range.support = omitted ? Infinity : support;
  return range;
}

export function unionPlotRanges(a, b) {
  if (!a) return b;
  if (!b) return a;
  return { min: Math.min(a.min, b.min), max: Math.max(a.max, b.max) };
}

export function finiteComponentRange(real, imag) {
  return unionPlotRanges(finitePlotRange(real), finitePlotRange(imag));
}

export function sharedComplexPlotRange(real, imag, { range = finiteComponentRange(real, imag), magnitude } = {}) {
  return paddedPlotRange(range?.min, range?.max, .15, magnitude);
}

/** Equal spans preserve complex-plane geometry. Unlocking permits different
 * centers, not different units per pixel that would turn circles into ellipses. */
export function complexPlaneBounds(realRange, imagRange, locked, padding = .1) {
  const r = realRange ?? { min: 0, max: 0 };
  const i = imagRange ?? { min: 0, max: 0 };
  const common = unionPlotRanges(r, i);
  const x = locked ? common : r, y = locked ? common : i;
  const cx = locked ? 0 : x.min / 2 + x.max / 2, cy = locked ? 0 : y.min / 2 + y.max / 2;
  const radius = locked ? (Math.max(Math.abs(common.min), Math.abs(common.max)) || 1) : Math.max(x.max / 2 - x.min / 2, y.max / 2 - y.min / 2);
  const peak = Math.max(Math.abs(common.min), Math.abs(common.max));
  const extent = Math.max(radius || (peak || 1) * .5, peak * Number.EPSILON * 8) * (1 + padding);
  return { minRe: cx - extent, maxRe: cx + extent, minIm: cy - extent, maxIm: cy + extent };
}

export function histogramPairRanges(real, imag) {
  const histograms = [real, imag].filter(h => h && h.finiteSamples?.length !== 0);
  return {
    min: histograms.length ? Math.min(...histograms.map(h => h.binMin)) : 0,
    max: histograms.length ? Math.max(...histograms.map(h => h.binMax)) : 1,
    countMax: Math.max(1, ...histograms.flatMap(h => h.counts)) * 1.1,
  };
}
