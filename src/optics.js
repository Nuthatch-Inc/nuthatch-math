import { circularShiftPlane2D } from './circularShift2D.js';
import { createFFT1DStaging, NORMALIZE_NONE, NORMALIZE_N } from './fourier.js';

/** Reuse line storage for successive transforms of the same grid. The optional
 * activeColumns hint can skip vertical FFTs whose entire output is known
 * to vanish. It does not replace the caller's final support check. */
export function createLineTransform(computeFFT1D, rows, cols, normalization) {
  const rowWorkspace = createFFT1DStaging(cols);
  const colWorkspace = rows === cols ? rowWorkspace : createFFT1DStaging(rows);

  // A one-row or one-column image is already contiguous. Its other
  // transform would consist entirely of length-one identities.
  if (rows === 1 || cols === 1) {
    const work = rows === 1 ? rowWorkspace : colWorkspace;
    return function transformLine(real, imag, inverse = false) {
      const norm = normalization ?? (inverse ? NORMALIZE_N : NORMALIZE_NONE);
      return computeFFT1D(real, imag, false, inverse, norm,
        work, { real, imag });
    };
  }

  // Gather neighboring columns in one visit to each row. Offset the
  // stride by one double to avoid cache conflicts on power-of-two grids.
  // The two FFT plans use at most 48 bytes per axis sample, leaving
  // 16 (one complex value) per sample for this block. A square grid
  // shares a plan, which leaves room for four full columns and padding.
  const stride = rows + 1;
  const width = rows === cols ? Math.min(4, cols) : Math.min(8, Math.floor((rows + cols) / stride));
  const blockR = new Float64Array(width * stride);
  const blockI = new Float64Array(width * stride);
  const columns = Array.from({ length: width }, (_, c) => ({
    real: blockR.subarray(c * stride, c * stride + rows),
    imag: blockI.subarray(c * stride, c * stride + rows),
  }));

  return function transform(re, im, inverse = false, activeColumns) {
    const norm = normalization ?? (inverse ? NORMALIZE_N : NORMALIZE_NONE);
    for (let row = 0; row < rows; row++) {
      const start = row * cols;
      const real = re.subarray(start, start + cols);
      const imag = im.subarray(start, start + cols);
      computeFFT1D(real, imag, false, inverse, norm, rowWorkspace, { real, imag });
    }
    for (let x = 0; x < cols; x += width) {
      const count = Math.min(width, cols - x);
      for (let r = 0; r < rows; r++) {
        const base = r * cols + x;
        for (let c = 0, j = r; c < count; c++, j += stride) {
          blockR[j] = re[base + c];
          blockI[j] = im[base + c];
        }
      }
      for (let c = 0; c < count; c++) {
        const column = columns[c];
        // When the pupil geometry rules out a whole output column, all its
        // lags are exactly zero. Avoid transforming horizontal roundoff.
        if (activeColumns && !activeColumns[x + c]) {
          column.real.fill(0);
          column.imag.fill(0);
          continue;
        }
        computeFFT1D(column.real, column.imag, false, inverse, norm, colWorkspace, column);
      }
      for (let r = 0; r < rows; r++) {
        const base = r * cols + x;
        for (let c = 0, j = r; c < count; c++, j += stride) {
          re[base + c] = blockR[j];
          im[base + c] = blockI[j];
        }
      }
    }
    return { real: re, imag: im };
  };
}

/** Move bin zero to an integer index, wrapping both axes. An optional
 * destination must be private and disjoint from the input. */
export function fftshift2D(arr, rows, cols, origin, out) {
  const x = origin?.x ?? Math.floor(cols / 2);
  const y = origin?.y ?? Math.floor(rows / 2);
  return circularShiftPlane2D(arr, rows, cols, x, y, out);
}

/** The inverse moves by ceil(N/2), including on odd axes. */
export function ifftshift2D(arr, rows, cols) {
  return fftshift2D(arr, rows, cols, { x: Math.ceil(cols / 2), y: Math.ceil(rows / 2) });
}

/**
 * Centered spatial-frequency axis in cycles/length for an N-sample axis with
 * sample spacing d. Matches the layout produced by fftshift2D.
 */
export function fftFreq(N, d = 1) {
  const f = new Float64Array(N);
  const start = -Math.floor(N / 2);
  for (let i = 0; i < N; i++) f[i] = (start + i) / (N * d);
  return f;
}

export function pupilPeaks(pupilRe, pupilIm, rows, cols) {
  if (pupilRe.length !== rows * cols || pupilIm.length !== rows * cols) {
    throw new RangeError('Pupil channels must match rows × columns');
  }
  let re = 0, im = 0;
  for (let i = 0; i < pupilRe.length; i++) {
    if (!Number.isFinite(pupilRe[i]) || !Number.isFinite(pupilIm[i])) throw new RangeError('Pupil samples must be finite');
    re = Math.max(re, Math.abs(pupilRe[i]));
    im = Math.max(im, Math.abs(pupilIm[i]));
  }
  return { re, im, scale: Math.max(re, im) || 1 };
}

// Translation of the pupil cancels in the squared magnitude. Keep this
// intensity in natural order until the final display shift. The two private
// FFT planes also serve as the input and workspace for the transfer FFT.
export function pupilIntensity(pupilRe, pupilIm, scale, transform, { gainRe = 1, gainIm = 1, includeStrehl = false } = {}) {
  const real = Float64Array.from(pupilRe), imag = Float64Array.from(pupilIm);
  let amplitudeSum = 0, correction = 0;
  if (scale !== 1 || gainRe !== 1 || gainIm !== 1 || includeStrehl) {
    for (let i = 0; i < real.length; i++) {
      // The boosted peak is bounded by scale. Scaling the divisor instead
      // could round away most of its significant digits at subnormal levels.
      real[i] = real[i] * gainRe / scale;
      imag[i] = imag[i] * gainIm / scale;
      if (includeStrehl) {
        // Zero phase aligns every amplitude at DC. Both components are
        // scaled to at most one. Compensate for faint samples on large grids.
        const amplitude = Math.sqrt(real[i] ** 2 + imag[i] ** 2) - correction;
        const next = amplitudeSum + amplitude;
        correction = (next - amplitudeSum) - amplitude;
        amplitudeSum = next;
      }
    }
  }
  transformPupilIntensity(real, imag, transform);
  return { real, imag, idealPower: includeStrehl ? amplitudeSum ** 2 : undefined };
}

// The caller owns both writable planes and has already scaled the pupil.
// The intensity replaces the real plane. The imaginary plane is now scratch.
export function transformPupilIntensity(real, imag, transform) {
  transform(real, imag);
  for (let i = 0; i < real.length; i++) real[i] = real[i] * real[i] + imag[i] * imag[i];
}

export function summarizePSF(intensity, rows, cols, params = {}, idealPower) {
  const psf = fftshift2D(intensity, rows, cols, params.outputOrigin);
  let sum = 0;
  for (let i = 0; i < psf.length; i++) sum += psf[i];
  if (params.normalize !== false && sum > 0) {
    for (let i = 0; i < psf.length; i++) psf[i] /= sum;
  }
  let peak = 0;
  let peakIndex = -1;
  for (let i = 0; i < psf.length; i++) {
    if (psf[i] > peak) {
      peak = psf[i];
      peakIndex = i;
    }
  }
  const result = { psf, peak, peakIndex };
  if (idealPower !== undefined) {
    // Parseval gives both pupils the same total, rows × cols × Σ|P|².
    // Roundoff at perfect focus can exceed the physical upper bound by a few ulps.
    result.idealPeak = sum > 0 ? Math.min(1, idealPower / sum) : 0;
    result.strehl = result.idealPeak > 0 ? Math.min(1, peak / result.idealPeak) : null;
  }
  return result;
}

/**
 * Intensity PSF centered and normalized to unit sum by default.
 * With includeStrehl, also return the unit-sum idealPeak at zero pupil
 * phase and the sampled maximum ratio strehl (null for a dark pupil).
 */
export function computePointSpread(createFFT2DTransform, pupilRe, pupilIm, rows, cols, params = {}) {
  if (params.includeStrehl && params.normalize === false) {
    throw new RangeError('Sampled Strehl requires a normalized PSF');
  }
  const peaks = pupilPeaks(pupilRe, pupilIm, rows, cols);
  // A common amplitude scale cancels in a unit-sum PSF. Remove it before
  // squaring so neither tiny nor huge finite pupils lose their shape.
  const scale = params.normalize === false ? 1 : peaks.scale;
  const { real, idealPower } = pupilIntensity(pupilRe, pupilIm, scale, createFFT2DTransform(rows, cols),
    { includeStrehl: params.includeStrehl });
  return summarizePSF(real, rows, cols, params, idealPower);
}
