// Display bounds only. The result's actual extrema and samples stay intact.
// A translated point has constant Fourier magnitude. Allow one relative
// Float32 step per butterfly stage plus four for magnitude, power or log.
// Use a relative allowance so faint, varying signals keep their contrast.
export function spectrumDisplayRange2D(range, sampleCount) {
  if (!range || !(sampleCount > 0)) return range;
  const { min, max } = range;
  if (!(min > 0 && max >= min && Number.isFinite(max))) return range;
  const steps = Math.ceil(Math.log2(sampleCount)) + 4;
  return max - min <= steps * 2 ** -23 * max ? { ...range, min: 0 } : range;
}
