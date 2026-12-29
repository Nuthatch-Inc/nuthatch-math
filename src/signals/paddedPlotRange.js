import { scaledRangeSpan } from './plotRangeGeometry.js';

/** Presentation bounds only. The tolerance belongs to the quantity on
 * the axis, never to the samples or the values shown at the cursor. */
export function paddedPlotRange(min, max, fraction = .1, magnitude = null) {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: -1, max: 1 };
  const peak = Math.max(Math.abs(min), Math.abs(max));
  // Interpolation across a periodic seam can amplify the roundoff in a
  // steady tone. Allow a small, fixed relative error in |z|, independent
  // of signal length. Squaring doubles it. A logarithm turns a relative
  // change into an absolute one, even at log(1) = 0. The operation uses
  // natural units and the display control uses base 10.
  const tolerance = magnitude ? (magnitude.squared ? 512 : 256) : 32;
  const log = magnitude?.logarithm;
  const unit = log === 'ln' ? 1 : log === 'log10' ? Math.LOG10E : peak;
  const nearlyConstant = max - min <= unit * (tolerance * Number.EPSILON);
  const constantScale = log ? Math.max(1, peak) : (peak || 10);
  const padding = nearlyConstant ? Math.max(Number.MIN_VALUE, constantScale * .1)
    : scaledRangeSpan(min, max, fraction);
  return {
    min: Math.max(-Number.MAX_VALUE, min - padding),
    max: Math.min(Number.MAX_VALUE, max + padding),
  };
}
