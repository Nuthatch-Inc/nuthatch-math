/**
 * polychromaticPSF.js - Broadband (polychromatic) point-spread function. The
 * incoherent broadband PSF is the spectrally weighted sum of monochromatic PSFs:
 *
 *   PSF(x) = sum_i w_i * PSF_{lambda_i}(x)
 *
 * Two wavelength effects are modeled:
 *   1. Chromatic phase: a pupil OPD W (metres) gives phase 2*pi*W/lambda, so
 *      aberrations matter less at longer wavelengths.
 *   2. Chromatic scale: a diffraction PSF widens with lambda; each monochromatic
 *      PSF is resampled by lambda/lambda_ref about the center before summing.
 *
 * Pupil is given as a real amplitude A and an OPD map W (metres), both centered,
 * row-major Float64Arrays of length rows*cols. The result is normalized to unit
 * sum.
 */

import { isWASMFFTAvailable } from '../FFT1D.js';
import { sameSamples } from './iterationWorkspace.js';
import { transformPupilIntensity } from './psfOtfMtf.js';
import { createFFT2DTransform, fftshift2D } from './opticsFFT.js';
import { pupilPhase } from './pupilPhase.js';
import { polychromaticScaleInRange } from './polychromaticDefinition.js';

// Accumulate directly on the common grid. A private, resampled full
// frame per wavelength otherwise dominates memory traffic on wide bands.
function accumulatePSF(acc, psf, rows, cols, scale, weight, { x0, fx }) {
  if (weight === 0) return;
  if (scale === 1) {
    for (let p = 0; p < acc.length; p++) acc[p] += weight * psf[p];
    return;
  }
  const area = scale * scale;
  const cx = Math.floor(cols / 2);
  const cy = Math.floor(rows / 2);
  // Horizontal interpolation and zero padding are the same in every row.
  let begin = 0, end = cols;
  for (let c = 0; c < cols; c++) {
    const x = (c - cx) / scale + cx;
    if (x <= -1) { begin = c + 1; continue; }
    if (x >= cols) { end = c; break; }
    x0[c] = Math.floor(x);
    fx[c] = x - x0[c];
  }
  for (let r = 0; r < rows; r++) {
    const y = (r - cy) / scale + cy;
    if (y <= -1 || y >= rows) continue;
    const y0 = Math.floor(y), fy = y - y0;
    const top = y0 >= 0, bottom = y0 + 1 < rows;
    for (let c = begin; c < end; c++) {
      const x = x0[c], f = fx[c], p = y0 * cols + x;
      const topLeft = top && x >= 0 ? psf[p] : 0;
      const topRight = top && x + 1 < cols ? psf[p + 1] : 0;
      const bottomLeft = bottom && x >= 0 ? psf[p + cols] : 0;
      const bottomRight = bottom && x + 1 < cols ? psf[p + cols + 1] : 0;
      const value = topLeft * (1 - f) * (1 - fy) + topRight * f * (1 - fy)
        + bottomLeft * (1 - f) * fy + bottomRight * f * fy;
      acc[r * cols + c] += weight * (value / area);
    }
  }
}

// Keep the raw peak for Strehl and normalize this wavelength's image for mixing.
function monochromaticImage(real, imag, rows, cols, transform) {
  transformPupilIntensity(real, imag, transform);
  const psf = fftshift2D(real, rows, cols, undefined, imag);
  let power = 0, peak = 0;
  for (let p = 0; p < psf.length; p++) {
    power += psf[p];
    if (psf[p] > peak) peak = psf[p];
  }
  if (power > 0) for (let p = 0; p < psf.length; p++) psf[p] /= power;
  return { psf, peak };
}

// On a uniform path, editing wavelengths only changes the resampling.
// Cache the centered diffraction image before weighting or rescaling. It
// remains private to the worker and is never transferred as the output.
function uniformPupilImage(amplitude, rows, cols, workspace) {
  const saved = workspace?.pupil;
  const wasm = isWASMFFTAvailable();
  if (saved && saved.rows === rows && saved.cols === cols && saved.wasm === wasm &&
      sameSamples(saved.amplitude, amplitude)) return saved.image;

  const real = Float64Array.from(amplitude);
  const imag = new Float64Array(real.length);
  const image = monochromaticImage(real, imag, rows, cols, createFFT2DTransform(rows, cols));
  if (workspace) {
    // The shifted intensity occupies imag. Reuse the spent real plane
    // for an independent snapshot of the illuminated pupil.
    real.set(amplitude);
    workspace.pupil = { rows, cols, wasm, amplitude: real, image };
  }
  return image;
}

function preparePupil(amplitude, opd, N) {
  if (amplitude?.length !== N || opd?.length !== N) return null;
  // Both unit-sum shape and peak ratios cancel a common pupil amplitude.
  // Normalize once before raw FFT powers; per-component rescaling would corrupt
  // phase and separately normalizing reference/aberrated pupils corrupts Strehl.
  let amplitudeScale = 0;
  let firstPath, variablePath = false;
  for (let p = 0; p < N; p++) {
    const a = amplitude[p], path = opd[p];
    if (!Number.isFinite(a) || !Number.isFinite(path)) return null;
    if (a === 0) continue;
    amplitudeScale = Math.max(amplitudeScale, Math.abs(a));
    // A common optical path changes only the overall phase, and phase
    // outside the illuminated pupil has no effect on the diffraction.
    firstPath ??= path;
    if (path !== firstPath) variablePath = true;
  }
  const normalize = amplitudeScale > 0 && amplitudeScale !== 1;
  const scaledAmplitude = normalize ? new Float64Array(N) : amplitude;
  // The unaberrated |A| pupil peaks at DC, where all samples add in phase.
  let idealAmplitudeSum = 0;
  for (let p = 0; p < N; p++) {
    if (normalize) scaledAmplitude[p] = amplitude[p] / amplitudeScale;
    idealAmplitudeSum += Math.abs(scaledAmplitude[p]);
  }
  const idealPeak = idealAmplitudeSum ** 2;
  return { scaledAmplitude, idealPeak, variablePath };
}

/**
 * @param {Float64Array} amplitude pupil amplitude A (centered)
 * @param {Float64Array} opd pupil OPD W in metres (centered); pass zeros for none
 * @param {number} rows
 * @param {number} cols
 * @param {object} opts
 * @param {number[]} opts.wavelengths metres
 * @param {ArrayLike<number>} [opts.weights] spectral weights in an array or numeric typed array (default uniform)
 * @param {object} [opts.workspace] private storage for serial wavelength edits
 * @param {number} [opts.referenceWavelength] scale reference (default middle wl)
 * @returns {{ psf: Float64Array, peak: number, peakIndex: number,
 *            perWavelength: Array<{ wavelength, weight, strehl }> }}
 */
export function polychromaticPSF(amplitude, opd, rows, cols, opts = {}) {
  const wavelengths = opts.wavelengths;
  if (!wavelengths?.length || !wavelengths.every?.(w => Number.isFinite(w) && w > 0)) {
    console.error('polychromaticPSF: wavelengths must be positive and finite');
    return null;
  }
  const N = rows * cols;
  const weightsIn = opts.weights ?? wavelengths.map(() => 1);
  if (weightsIn.length !== wavelengths.length || !weightsIn.every?.(w => Number.isFinite(w) && w >= 0)) {
    console.error('polychromaticPSF: supply one nonnegative finite weight per wavelength');
    return null;
  }
  let weightScale = 0;
  for (const w of weightsIn) weightScale = Math.max(weightScale, w);
  if (weightScale === 0) {
    console.error('polychromaticPSF: spectral weights must include positive power');
    return null;
  }
  // Weights are relative; normalize their scale before summing to avoid overflow.
  let wSum = 0;
  for (const w of weightsIn) wSum += w / weightScale;
  // TypedArray.map preserves its input type. A sensor's integer counts would
  // otherwise truncate every fractional normalized weight to zero.
  const weights = Float64Array.from(weightsIn, (w) => (w / weightScale) / wSum);
  const lambdaRef = opts.referenceWavelength ?? wavelengths[Math.floor(wavelengths.length / 2)];
  if (!Number.isFinite(lambdaRef) || lambdaRef <= 0) {
    console.error('polychromaticPSF: reference wavelength must be positive and finite');
    return null;
  }

  const pupil = preparePupil(amplitude, opd, N);
  if (!pupil) {
    console.error('polychromaticPSF: finite amplitude and OPD maps must match rows × columns');
    return null;
  }
  if (!wavelengths.every(lambda => polychromaticScaleInRange(lambda, lambdaRef))) {
    console.error('polychromaticPSF: wavelength scaling exceeds finite numerical range');
    return null;
  }
  const { scaledAmplitude, idealPeak, variablePath } = pupil;
  const acc = new Float64Array(N);
  const perWavelength = [];
  const columns = { x0: new Int32Array(cols), fx: new Float64Array(cols) };
  // Reuse two private planes and one transform across wavelengths.
  // Each image is consumed before the next distinct pupil overwrites it.
  let mono, re, im, transform;
  if (variablePath) {
    if (opts.workspace) opts.workspace.pupil = null;
    transform = createFFT2DTransform(rows, cols);
    re = new Float64Array(N);
    im = new Float64Array(N);
  } else {
    mono = uniformPupilImage(scaledAmplitude, rows, cols, opts.workspace);
  }
  for (let i = 0; i < wavelengths.length; i++) {
    const lambda = wavelengths[i];
    if (variablePath && (i === 0 || lambda !== wavelengths[i - 1])) {
      for (let p = 0; p < N; p++) {
        if (scaledAmplitude[p] === 0) {
          re[p] = im[p] = 0;
          continue;
        }
        const phase = pupilPhase(opd[p], lambda);
        re[p] = scaledAmplitude[p] * Math.cos(phase);
        im[p] = scaledAmplitude[p] * Math.sin(phase);
      }
      mono = monochromaticImage(re, im, rows, cols, transform);
    }
    const strehl = idealPeak > 0 ? mono.peak / idealPeak : 0;
    const w = weights[i];
    accumulatePSF(acc, mono.psf, rows, cols, lambda / lambdaRef, w, columns);
    perWavelength.push({ wavelength: lambda, weight: w, strehl });
  }

  // Normalize to unit sum.
  let sum = 0;
  for (let p = 0; p < N; p++) sum += acc[p];
  let peak = 0;
  let peakIndex = -1;
  for (let p = 0; p < N; p++) {
    if (sum > 0) acc[p] /= sum;
    if (acc[p] > peak) {
      peak = acc[p];
      peakIndex = p;
    }
  }
  return { psf: acc, peak, peakIndex, perWavelength };
}
