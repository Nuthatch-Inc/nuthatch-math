// A rejected tone can leave FFT roundoff. Limit preview magnification
// relative to the filter input, using the same 32-epsilon allowance as
// paddedPlotRange for ordinary traces. This never changes a sample.
export function filterPreviewFloor(inputPeak, epsilon = Number.EPSILON) {
  if (!Number.isFinite(inputPeak) || inputPeak <= 0 || !Number.isFinite(epsilon) || epsilon <= 0) return 0;
  const floor = inputPeak * (32 * epsilon);
  return Number.isFinite(floor) ? floor : 0;
}
