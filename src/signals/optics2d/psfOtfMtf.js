import { computePointSpread } from '../../optics.js';
import { computePupilResponses, computePupilTransfer, normalizeTransfer } from '../../transfer.js';
export { mtfFromOTF } from '../../transfer.js';
export { transformPupilIntensity } from '../../optics.js';
import { convolveReal } from './realConvolution.js';
/**
 * psfOtfMtf.js - Point-spread function, optical transfer function, modulation
 * transfer function, and image-formation math for a 2D pupil.
 *
 * Pupil P(u,v) is a complex field (amplitude * exp(j phase aberration)), row-major
 * Float64Arrays of length rows*cols, centered on the array.
 *
 *   PSF  = |F{P}|^2            (incoherent point image, fftshifted, normalized to unit sum)
 *   OTF  = F{PSF}              (normalized so OTF(0) = 1; equals the pupil autocorrelation)
 *   MTF  = |OTF|
 *   Strehl ratio  = PSF_peak(aberrated) / PSF_peak(unaberrated)  ~ exp(-sigma_phi^2)  (Marechal)
 */

import { createFFT2DTransform, fft2DForward, fft2DInPlace, fftshift2D, ifftshift2D } from './opticsFFT.js';

/** A private natural-order FFT result can be returned directly for corner DC. */
function placeSpectrum(spectrum, rows, cols, origin) {
  if (origin?.x === 0 && origin.y === 0) return spectrum;
  return {
    real: fftshift2D(spectrum.real, rows, cols, origin),
    imag: fftshift2D(spectrum.imag, rows, cols, origin),
  };
}

/** Coherent amplitude PSF h = F{P}, centered by default. Returns { real, imag }. */
export function coherentPSF(pupilRe, pupilIm, rows, cols, outputOrigin) {
  const inR = ifftshift2D(pupilRe, rows, cols);
  const inI = ifftshift2D(pupilIm, rows, cols);
  const spec = fft2DForward(inR, inI, rows, cols);
  return placeSpectrum(spec, rows, cols, outputOrigin);
}

// Pass Chirplet's configured transform to the shared intensity calculation.
export function incoherentPSF(pupilRe, pupilIm, rows, cols, params) {
  return computePointSpread(createFFT2DTransform, pupilRe, pupilIm, rows, cols, params);
}

/**
 * OTF from a PSF: F{PSF} normalized so OTF(0) = 1. PSF is centered; result is
 * centered. Returns { real, imag } with DC at the center by default.
 */
export function otfFromPSF(psf, rows, cols, outputOrigin) {
  const inR = ifftshift2D(psf, rows, cols);
  const inI = new Float64Array(rows * cols);
  return normalizeTransfer(fft2DInPlace(inR, inI, rows, cols), rows, cols, outputOrigin);
}

export function otfFromPupil(pupilRe, pupilIm, rows, cols, outputOrigin) {
  return computePupilTransfer(createFFT2DTransform, pupilRe, pupilIm, rows, cols, outputOrigin, false).otf;
}

export function pupilToPsfOtfMtf(pupilRe, pupilIm, rows, cols) {
  return computePupilResponses(createFFT2DTransform, pupilRe, pupilIm, rows, cols);
}

/**
 * Strehl ratio from an aberrated pupil relative to its aberration-free version
 * (same amplitude, zero phase). Uses the brightest sample anywhere on the
 * grid. A dark pupil retains this helper's historical zero result.
 */
export function strehlRatio(pupilRe, pupilIm, rows, cols) {
  return incoherentPSF(pupilRe, pupilIm, rows, cols, { includeStrehl: true }).strehl ?? 0;
}

// --- Image formation -------------------------------------------------------

/**
 * Incoherent imaging: image intensity = |h|^2 (*) object intensity, where the
 * PSF kernel is the centered incoherent PSF. objectIntensity is real.
 */
export function incoherentImage(objectIntensity, psf, rows, cols) {
  return suppressNegativeRoundoff(convolveReal(objectIntensity, psf, rows, cols), objectIntensity, psf);
}

// A direct normalized pupil overlap has a nonnegative kernel of unit sum.
// For a supplied kernel, check its signs and measure its gain instead.
export function suppressNegativeRoundoff(image, objectIntensity, psf = null) {
  // Only check the operands if a dark fringe came back negative. A
  // weighted sum of nonnegative intensities cannot be negative, but the
  // FFT can leave a small residual there and invalidate a Poisson model.
  let first = 0;
  while (first < image.length && image[first] >= 0) first++;
  if (first === image.length) return image;
  let peak = 0, gain = psf ? 0 : 1;
  for (let i = 0; i < image.length; i++) {
    if (!(objectIntensity[i] >= 0) || (psf && !(psf[i] >= 0))) return image; // signed linear extension
    peak = Math.max(peak, objectIntensity[i]);
    if (psf) gain += psf[i];
  }
  // Peak × PSF sum bounds the output. Allow for rounding over the
  // transforms and spectral product at this size.
  const tolerance = 16 * Math.ceil(Math.log2(image.length)) * Number.EPSILON * peak * gain;
  if (Number.isFinite(tolerance)) {
    for (let i = first; i < image.length; i++) {
      if (image[i] < 0 && image[i] >= -tolerance) image[i] = 0;
    }
  }
  return image;
}

/**
 * Coherent imaging: image field = h (*) object field, then intensity = |.|^2.
 * The amplitude PSF h is complex and centered. Returns { field, intensity }.
 */
export function coherentImage(objRe, objIm, hRe, hIm, rows, cols) {
  const hRs = ifftshift2D(hRe, rows, cols);
  const hIs = ifftshift2D(hIm, rows, cols);
  const H = fft2DForward(hRs, hIs, rows, cols);
  return imageFromNaturalTransfer(objRe, objIm, H.real, H.imag, rows, cols);
}

/** Centered coherent transfer pupil, rather than a spatial amplitude kernel.
 * Shares the same field/intensity calculation as coherentImage, without an
 * inverse/forward round trip to turn a known pupil into a kernel and back.
 */
export function coherentImageFromPupil(objRe, objIm, pupilRe, pupilIm, rows, cols) {
  return imageFromNaturalTransfer(objRe, objIm,
    ifftshift2D(pupilRe, rows, cols), ifftshift2D(pupilIm, rows, cols), rows, cols);
}

/** Shared coherent field/intensity kernel for a prepared natural-order transfer
 * array. The spatial-kernel, centered-pupil and multi-source Abbe adapters all
 * use this calculation; callers may prepare their transfer array once.
 */
export function imageFromNaturalTransfer(objRe, objIm, transferRe, transferIm, rows, cols) {
  const field = fft2DForward(objRe, objIm, rows, cols);
  for (let i = 0; i < field.real.length; i++) {
    const re = field.real[i], im = field.imag[i];
    field.real[i] = re * transferRe[i] - im * transferIm[i];
    field.imag[i] = re * transferIm[i] + im * transferRe[i];
  }
  fft2DInPlace(field.real, field.imag, rows, cols, true);
  return { field, intensity: detectedIntensity(field.real, field.imag) };
}

/** Intensity detection after coherent filtering, including unit transmission. */
export function detectedIntensity(real, imag, Output = Float64Array) {
  const intensity = new Output(real.length);
  for (let i = 0; i < intensity.length; i++) {
    intensity[i] = real[i] * real[i] + imag[i] * imag[i];
  }
  return intensity;
}
