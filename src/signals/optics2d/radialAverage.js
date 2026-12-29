/**
 * radialAverage.js - Azimuthal (radial) averaging of a centered 2D array into a
 * 1D radial profile. Used for radially-averaged MTF, PSF profiles, and
 * power-spectral-density curves.
 *
 * Input is a row-major plane of length rows*cols, assumed centered about the geometric midpoint (not necessarily the FFT DC bin). Returns the mean value in each
 * integer-radius bin plus bin radii and sample counts.
 */

import { additionResidual, binary64Units, divideBinary64Units } from '../../math/binaryParts.js';
import { sampleMean } from '../sampleStatistics.js';
import { complexMagnitude, complexSquaredMagnitude } from '../complexRepresentations.js';

function radialBin(x, y, width) {
  let squared = x * x + y * y;
  if (!Number.isFinite(squared) || squared < 2 ** -1022) {
    // Extreme offsets and widths can still describe a short profile.
    const dx = x / width, dy = y / width;
    squared = dx * dx + dy * dy;
    width = 1;
  }
  // Compare against the nearest ring edge. A rounded root can cross a
  // fractional boundary and Math.hypot(20, 99) can round below 101.
  const edge = Math.round(Math.sqrt(squared) / width);
  const radius = edge * width;
  return squared < radius * radius ? edge - 1 : edge;
}

/**
 * @param {ArrayLike<number>} data scalar values, or the real plane of a complex field
 * @param {number} rows
 * @param {number} cols
 * @param {object} [params]
 * @param {ArrayLike<number>} [params.imaginary] supply the matching imaginary plane to average complex magnitudes in each annulus
 * @param {boolean} [params.intensity=false] square the magnitude of each sample before averaging
 * @param {number} [params.centerX] center column (default geometric center)
 * @param {number} [params.centerY] center row (default geometric center)
 * @param {boolean} [params.circular=false] measure shortest periodic distances to an indexed pixel
 * @param {number} [params.binWidth=1] radial bin width in pixels
 * @param {boolean} [params.returnImage=false] also expand means to their original annuli
 * @param {boolean} [params.forUpload=false] round the expanded image to Float32 after averaging
 * @returns {{ image?: Float64Array|Float32Array, radii: Float64Array, profile: Float64Array, counts: Int32Array }}
 */
export function radialAverage(data, rows, cols, params = {}) {
  if (![rows, cols].every(v => Number.isInteger(v) && v > 0) || data?.length !== rows * cols) throw new RangeError('Radial data must match positive integer rows × columns');
  const { imaginary } = params;
  if (imaginary != null && imaginary.length !== data.length) throw new RangeError('Radial input channels must match rows × columns');
  const cx = params.centerX ?? (cols - 1) / 2;
  const cy = params.centerY ?? (rows - 1) / 2;
  const binWidth = params.binWidth ?? 1;
  if (![cx, cy, binWidth].every(Number.isFinite) || binWidth <= 0) throw new RangeError('Radial center must be finite and bin width positive');
  const { circular = false } = params;
  if (typeof circular !== 'boolean' || (circular && (!Number.isInteger(cx) || !Number.isInteger(cy)
      || cx < 0 || cx >= cols || cy < 0 || cy >= rows))) {
    throw new RangeError('Circular radial averaging requires an indexed center inside the image.');
  }
  // On a periodic grid the farthest bin is half a period from the origin
  // on each axis. At the corner this puts bins +1 and −1 in the same ring.
  const maxX = circular ? Math.floor(cols / 2) : Math.max(cx, cols - 1 - cx);
  const maxY = circular ? Math.floor(rows / 2) : Math.max(cy, rows - 1 - cy);
  const nBins = radialBin(maxX, maxY, binWidth) + 1;
  // Prevent a tiny width or distant center from allocating an unbounded profile.
  if (!Number.isSafeInteger(nBins) || nBins > 1048576) throw new RangeError('Radial profile exceeds the 1048576-bin limit');
  const profile = new Float64Array(nBins);
  const counts = new Int32Array(nBins);
  // The bin cap above keeps every temporary index exact in Float32.
  const ImageArray = params.forUpload ? Float32Array : Float64Array;
  const image = params.returnImage ? new ImageArray(rows * cols) : undefined;
  // Sum each annulus before dividing. Updating a running mean rounds at
  // every pixel and can send a Float32 midpoint to different sides of a tie.
  // The radii buffer holds the per-ring roundoff until the means are final.
  const radii = new Float64Array(nBins);
  const magnitude = params.intensity ? complexSquaredMagnitude : imaginary ? complexMagnitude : null;
  const valueAt = index => magnitude ? magnitude(data[index], imaginary ? imaginary[index] : 0) : data[index];
  // With one-pixel bins both common centers have exact squared
  // distances in quarter-pixel units. Below the profile cap, the
  // nearest non-square root is more than 2^-23 from an integer.
  const unitGrid = binWidth === 1 && Number.isInteger(2 * cx) && Number.isInteger(2 * cy);
  // Only signed channels can cancel. Track any precision lost in the
  // compensation itself in exact units, without storing the pixels.
  let lost;
  const rowDistance = row => {
    const dy = Math.abs(row - cy);
    return circular ? Math.min(dy, rows - dy) : dy;
  };
  // As we scan a periodic row the nearest copy of cx changes at most
  // once, half a period after the copy nearest the first column.
  const firstCenter = circular && cx > cols / 2 ? cx - cols : cx;
  const cut = circular ? Math.floor(cols / 2) + firstCenter : cols;
  const nextCenter = firstCenter + cols;
  const binAt = (c, dy) => {
    const dx = c - (c <= cut ? firstCenter : nextCenter);
    return unitGrid ? Math.floor(Math.sqrt(dx * dx + dy * dy)) : radialBin(dx, dy, binWidth);
  };
  for (let r = 0; r < rows; r++) {
    const dy = rowDistance(r);
    for (let c = 0; c < cols; c++) {
      const index = r * cols + c;
      const value = valueAt(index);
      if (!Number.isFinite(value)) throw new RangeError('Radial samples must be finite');
      const bin = binAt(c, dy);
      // Keep the bin in the output buffer until its mean is ready.
      if (image) image[index] = bin;
      counts[bin]++;
      const sum = profile[bin];
      const next = sum + value;
      const residual = additionResidual(sum, value, next);
      const previous = radii[bin];
      const correction = previous + residual;
      if (!magnitude && residual) {
        const low = additionResidual(previous, residual, correction);
        if (low) {
          lost ??= new Map();
          lost.set(bin, (lost.get(bin) ?? 0n) + binary64Units(low));
        }
      }
      radii[bin] = correction;
      profile[bin] = next;
    }
  }

  let overflowBins;
  for (let b = 0; b < nBins; b++) {
    const correction = radii[b];
    const sum = profile[b] + correction;
    radii[b] = (b + 0.5) * binWidth;
    if (!counts[b]) continue;
    const low = lost?.get(b);
    if (!Number.isFinite(sum)) (overflowBins ??= new Map()).set(b, []);
    else if (low) profile[b] = divideBinary64Units(binary64Units(profile[b]) + binary64Units(correction) + low, counts[b]);
    else profile[b] = sum / counts[b];
  }
  // Only raw Float64 inputs can overflow a ring sum. Revisit those rings
  // together and let the shared mean restore the representable result.
  if (overflowBins) {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const index = r * cols + c;
      const bin = image ? image[index] : binAt(c, rowDistance(r));
      overflowBins.get(bin)?.push(valueAt(index));
    }
    for (const [bin, values] of overflowBins) profile[bin] = sampleMean(values);
  }
  if (image) {
    for (let i = 0; i < image.length; i++) image[i] = profile[image[i]];
  }
  return { radii, profile, counts, image };
}
