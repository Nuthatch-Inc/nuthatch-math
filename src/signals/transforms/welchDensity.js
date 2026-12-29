import { makeWindow } from '../operations/windowFunctions.js';
import { availableTaper } from './timeFrequencySettings.js';

// Reduce a completed Spectrogram, never its display texture. Its rows are
// unscaled |DFT|², DC first. With one sample per unit time the density at k/F
// is the mean row power divided by window energy. No detrending or folding.
export function welchDensity(power, bins, inputLength, { window, windowLength, hopSize }) {
  // The spectrogram can show one padded short row. Welch requires complete
  // segments. Padding *after* the window to reach the FFT size is fine.
  if (inputLength < windowLength || !availableTaper(window, windowLength)) return null;
  const frames = power.length / bins;
  if (frames !== 1 + Math.floor((inputLength - windowLength) / hopSize)) return null;
  let energy = 0;
  for (const w of makeWindow(window, windowLength)) energy += w * w;

  const values = new Float64Array(bins);
  for (let start = 0; start < power.length; start += bins) {
    for (let k = 0; k < bins; k++) values[k] += power[start + k];
  }
  let maximum = 0, sum = 0;
  for (let k = 0; k < bins; k++) {
    values[k] /= frames * energy;
    maximum = Math.max(maximum, values[k]);
    sum += values[k];
  }
  // Count unused samples both between windows (hop > length) and at the end.
  const skipped = inputLength - windowLength - (frames - 1) * Math.min(hopSize, windowLength);
  return { values, maximum, skipped, meanSquare: sum / bins };
}

// Each bin is Fs/F hertz wide instead of 1/F cycles/sample. Only the
// density changes, so its integral still equals the same frame mean square.
// Convert the small trace without rereading every spectrogram row.
export function welchDensityInHz(estimate, recordingRate) {
  if (!estimate || !Number.isFinite(recordingRate) || !(recordingRate / estimate.values.length > 0)) return null;
  const maximum = estimate.maximum / recordingRate;
  if (!Number.isFinite(maximum) || (maximum === 0 && estimate.maximum > 0)) return null;
  return { ...estimate, values: estimate.values.map(value => value / recordingRate), maximum };
}
