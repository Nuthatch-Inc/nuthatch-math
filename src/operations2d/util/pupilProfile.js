import { radialAverage } from '../../signals/optics2d/radialAverage.js';

// The PSF is already intensity. Squaring it again would move the
// encircled-energy radius inward. The MTF is an amplitude ratio.
// Measure the normalized output before upload, retaining only ring data.
export function pupilProfile(values, rows, cols, origin, component) {
  const { x: centerX, y: centerY } = origin;
  const { profile: means, counts } = radialAverage(values, rows, cols,
    { centerX, centerY, circular: true });
  return { means, counts, rows, cols, centerX, centerY, component, circular: true };
}
