import { binaryExponent } from './precision.js';
import { pupilOverlap, unitPupilEnergy } from './pupilOverlap.js';
import { pupilPeaks, pupilIntensity, summarizePSF } from './optics.js';

export function normalizeTransfer(spec, rows, cols, outputOrigin, { lags, unitEnergy, realOnly } = {}) {
  // A real PSF gives a Hermitian OTF. Lags equal to their negatives,
  // including DC and even-axis Nyquist intersections, are exactly real.
  spec.imag[0] = 0;
  if (cols % 2 === 0) spec.imag[cols / 2] = 0;
  if (rows % 2 === 0) {
    spec.imag[rows / 2 * cols] = 0;
    if (cols % 2 === 0) spec.imag[rows / 2 * cols + cols / 2] = 0;
  }
  const dcMag = unitEnergy || Math.abs(spec.real[0]) || 1;
  // Two unscaled transforms give N times the pupil autocorrelation.
  // For signed unit samples round the integer sum before normalizing.
  const size = spec.real.length;
  const sx = outputOrigin?.x ?? Math.floor(cols / 2);
  const sy = outputOrigin?.y ?? Math.floor(rows / 2);
  // Normalize directly into the requested order. For corner DC the transform
  // already owns both arrays, so explicitly clear any unreachable lags.
  const shifted = sx !== 0 || sy !== 0;
  const real = shifted ? new Float64Array(spec.real.length) : spec.real;
  const imag = shifted && !realOnly ? new Float64Array(size) : spec.imag;
  // A tiny component may have lost half its significant bits. Request
  // extra precision for sparse pupils. The threshold never sets a zero.
  const faint = Math.sqrt(Number.EPSILON);
  const refine = lags?.refine;
  for (let y = 0; y < rows; y++) {
    const out = (y + sy) % rows * cols;
    const realLags = lags?.real[y], imagLags = lags?.imag[y];
    if (shifted && lags && !realLags && !imagLags) continue;
    let j = out + sx;
    for (let x = 0, i = y * cols; x < cols; x++, i++, j++) {
      if (j === out + cols) j = out;
      if (!lags || realLags?.[x]) {
        const value = spec.real[i];
        real[j] = (unitEnergy ? Math.round(value / size) + 0 : value) / dcMag;
        if (refine && Math.abs(real[j]) < faint) real[j] = refine(x, y, false);
      } else if (!shifted) real[j] = 0;
      if (realOnly) continue;
      if (!lags || imagLags?.[x]) {
        const value = spec.imag[i];
        imag[j] = (unitEnergy ? Math.round(value / size) + 0 : value) / dcMag;
        if (refine && Math.abs(imag[j]) < faint) imag[j] = refine(x, y, true);
      } else if (!shifted) imag[j] = 0;
    }
  }
  return { real, imag };
}

// P(−r) = P(r) makes the intensity PSF even. Compare the actual complex
// field at the selected periodic origin, without a phase or amplitude cutoff.
function evenPupil(real, imag, rows, cols, origin) {
  const cx = 2 * (origin?.x ?? Math.floor(cols / 2)) + cols;
  const cy = 2 * (origin?.y ?? Math.floor(rows / 2)) + rows;
  for (let y = 0; y < rows; y++) {
    const other = (cy - y) % rows;
    if (other < y) continue;
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x, j = other * cols + (cx - x) % cols;
      if (real[i] !== real[j] || imag[i] !== imag[j]) return false;
    }
  }
  return true;
}

export function computePupilTransfer(createFFT2DTransform, pupilRe, pupilIm, rows, cols, origin, includePSF) {
  const { re, im, scale } = pupilPeaks(pupilRe, pupilIm, rows, cols);
  const transform = createFFT2DTransform(rows, cols);
  const { real, imag } = pupilIntensity(pupilRe, pupilIm, scale, transform);
  const result = includePSF ? summarizePSF(real, rows, cols, { outputOrigin: origin }) : {};
  const planes = re && im ? [pupilRe, pupilIm] : [re ? pupilRe : pupilIm];
  const lags = pupilOverlap(planes, rows, cols);
  const spec = transform(real, imag.fill(0), false, lags?.columns);
  const realOnly = !re || !im || evenPupil(pupilRe, pupilIm, rows, cols, origin);
  if (realOnly) {
    spec.imag.fill(0);
  } else {
    // Each imaginary term is b[n]a[n+k] − a[n]b[n+k] for P = a + ib.
    // At a large channel imbalance recover that cross term at higher gain,
    // using the same 12-bit margin as the other double-precision products.
    const bits = Math.abs(binaryExponent(re) - binaryExponent(im));
    if (bits > 12) {
      const gain = 2 ** Math.min(1023, bits - 1);
      const weak = pupilIntensity(pupilRe, pupilIm, scale, transform, { gainRe: re < im ? gain : 1, gainIm: im < re ? gain : 1 });
      transform(weak.real, weak.imag.fill(0), false, lags?.columns);
      // The boosted field has a different energy. Only the ordinary DC
      // from spec.real[0] can normalize the two recovered components.
      for (let i = 0; i < imag.length; i++) imag[i] = weak.imag[i] / gain;
    }
  }
  const unitEnergy = lags?.refine ? 0 : unitPupilEnergy(planes, scale);
  result.otf = normalizeTransfer(spec, rows, cols, origin, { lags, unitEnergy, realOnly });
  return result;
}

/** MTF = |OTF|. */
export function mtfFromOTF(otf, rows, cols) {
  const mtf = new Float64Array(rows * cols);
  for (let i = 0; i < mtf.length; i++) {
    mtf[i] = otf.imag[i] === 0 ? Math.abs(otf.real[i]) : Math.hypot(otf.real[i], otf.imag[i]);
  }
  return mtf;
}

/** The same pupil transform supplies all three normalized outputs. */
export function computePupilResponses(createFFT2DTransform, pupilRe, pupilIm, rows, cols, outputOrigin) {
  const result = computePupilTransfer(createFFT2DTransform, pupilRe, pupilIm, rows, cols, outputOrigin, true);
  return { ...result, mtf: mtfFromOTF(result.otf, rows, cols) };
}
