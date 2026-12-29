import { sourceSpectrum, filterPlanes } from './opticalSpectrum.js';
import { validateFFTLength } from '../fftDimension.js';
import { sampleMean } from '../sampleStatistics.js';
import { createFFT2DTransform } from './opticsFFT.js';
import { maskDisk, squaredBinLimit } from './fourFSystem.js';
import { detectedIntensity, suppressNegativeRoundoff } from './psfOtfMtf.js';

// With a uniform binary pupil, the incoherent transfer at (u,v) is the
// number of pupil sites still inside after that shift, divided by its area.
// Align the shorter axis with v to bound the row-pair work by rows × cols.
function applyDiskOverlap(real, imag, rows, cols, limit) {
  const height = Math.min(rows, cols), width = Math.max(rows, cols);
  const yStride = rows <= cols ? cols : 1, xStride = rows <= cols ? 1 : cols;
  const lengths = new Uint32Array(height);
  let area = 0;
  for (let y = 0; y < height; y++) {
    const d = Math.min(y, height - y);
    if (d * d > limit) continue;
    // Reaching the unmatched Nyquist bin on an even axis fills the row.
    lengths[y] = Math.min(width, 2 * Math.floor(Math.sqrt(limit - d * d)) + 1);
    area += lengths[y];
  }

  // For a fixed vertical shift the overlap of two partial rows starts at
  // min(a,b). Once the shorter interval reaches an edge, each step loses
  // one site until the overlap reaches max(0,a+b-width) on the circle.
  // Accumulate these slope changes before scanning horizontal shifts.
  const half = Math.floor(width / 2);
  const slopes = new Int32Array(half + 2);
  const gains = new Float64Array(half + 1);
  function applyLine(y) {
    for (let x = 0, i = y * yStride; x < width; x++, i += xStride) {
      const gain = gains[Math.min(x, width - x)];
      real[i] *= gain;
      imag[i] *= gain;
    }
  }
  for (let v = 0; v <= Math.floor(height / 2); v++) {
    let overlap = 0;
    slopes.fill(0);
    for (let y = 0; y < height; y++) {
      const a = lengths[y], b = lengths[(y + v) % height];
      if (!a || !b) continue;
      overlap += Math.min(a, b);
      if (a === width || b === width) continue;
      const middle = (a + b) / 2;
      slopes[1 + Math.abs(a - b) / 2]--;
      slopes[1 + Math.min(middle, width - middle)]++;
    }
    let slope = 0;
    for (let u = 0; u <= half; u++) {
      slope += slopes[u];
      overlap += slope;
      gains[u] = overlap / area;
    }
    // The disk is even on each axis. DC and Nyquist occur only once.
    applyLine(v);
    if (v && 2 * v !== height) applyLine(height - v);
  }
}

// The image stays in the object's coordinates. The coherent disk filters
// the field before detection. Incoherent imaging filters the real intensity.
export function circularImage(real, imag, rows, cols, { mode, pupilRadius }, Output = Float64Array, workspace) {
  validateFFTLength(rows);
  validateFFTLength(cols);
  const coherent = mode === 'coherent';
  const size = rows * cols;
  if (real?.length !== size || (coherent && imag?.length !== size)) {
    throw new RangeError('Image samples must match the grid dimensions.');
  }
  const limit = squaredBinLimit(pupilRadius);
  if (limit >= Math.floor(rows / 2) ** 2 + Math.floor(cols / 2) ** 2) {
    return coherent ? detectedIntensity(real, imag, Output) : new Output(real);
  }
  if (limit === 0) {
    const mean = sampleMean(real);
    return new Output(size).fill(coherent ? mean ** 2 + sampleMean(imag) ** 2 : mean);
  }
  const transform = createFFT2DTransform(rows, cols);
  const spectrum = sourceSpectrum(real, coherent ? imag : null, rows, cols, transform, workspace);
  const { real: re, imag: im } = filterPlanes(spectrum, workspace);
  if (coherent) maskDisk(re, im, rows, cols, limit, false);
  else applyDiskOverlap(re, im, rows, cols, limit);
  transform(re, im, true);
  if (coherent) return detectedIntensity(re, im, Output);
  suppressNegativeRoundoff(re, real);
  return Output === Float64Array ? re : new Output(re);
}
