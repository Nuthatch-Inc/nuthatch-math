/**
 * deconvolution.js - Image restoration from a known PSF.
 *
 *   Wiener:           F_hat = conj(H) / (|H|^2 + K) * G        (linear, one shot)
 *   Richardson-Lucy:  u <- u * corr( g / (u (*) h), h )        (iterative, Poisson)
 *
 * Convolutions are circular (FFT-based). The PSF is a centered real array; it is
 * ifftshifted internally so its center maps to the origin. Images are row-major
 * Float64Arrays of length rows*cols.
 */

import { gaussian2DValue } from '../generators2d/gaussian2DValue.js';
import { wienerMultiply, rlRatio, regularizationError, iterationError } from './restorationMath.js';
import { prepareRealTransfer, applyRealTransfer, applyRealTransferInPlace } from './realConvolution.js';
import { MAX_REUSABLE_OPTICS_PIXELS, sameSamples } from './iterationWorkspace.js';
import { isWASMFFTAvailable } from '../FFT1D.js';
import { sourceSpectrum } from './opticalSpectrum.js';
import { createFFT2DTransform } from './opticsFFT.js';

function validateImage(values, size, label, nonnegative = false) {
  if (values?.length !== size) throw new RangeError(`${label} must match rows × columns`);
  let scale = 0;
  for (let i = 0; i < size; i++) {
    const value = values[i];
    if (!Number.isFinite(value) || (nonnegative && value < 0)) throw new RangeError(`${label} must contain finite${nonnegative ? ' nonnegative' : ''} samples`);
    scale = Math.max(scale, Math.abs(value));
  }
  return scale;
}

/** Unit-sum sampled Gaussian. Same sigma convention/kernel as the generator. */
export function gaussianPSF(rows, cols, sigma) {
  if (!Number.isFinite(sigma) || sigma <= 0) throw new RangeError('PSF sigma must be positive and finite');
  const psf = new Float64Array(rows * cols);
  const cx = Math.floor(cols / 2), cy = Math.floor(rows / 2);
  for (let y = 0; y <= cy; y++) {
    const row = y * cols;
    for (let x = 0; x <= cx; x++) psf[row + x] = gaussian2DValue(x - cx, y - cy, sigma, sigma);
    for (let x = cx + 1; x < cols; x++) psf[row + x] = psf[row + 2 * cx - x];
  }
  for (let y = cy + 1; y < rows; y++) {
    const mirror = (2 * cy - y) * cols;
    psf.copyWithin(y * cols, mirror, mirror + cols);
  }
  // Sum the reflected samples in the original row-major order to retain rounding.
  let sum = 0;
  for (let i = 0; i < psf.length; i++) sum += psf[i];
  for (let i = 0; i < psf.length; i++) psf[i] /= sum;
  return psf;
}

/**
 * Generate a blurred image by circularly convolving an object with a PSF.
 * Useful for building test cases and forward models.
 */
export function convolvePSF(object, psf, rows, cols) {
  validateImage(object, rows * cols, 'Image');
  validateImage(psf, rows * cols, 'PSF');
  return applyRealTransfer(object, prepareRealTransfer(psf, rows, cols), rows, cols);
}

/**
 * Wiener deconvolution. K is the (constant) noise-to-signal power ratio; larger K
 * suppresses noise amplification at frequencies where |H| is small.
 */
export function wienerDeconvolve(blurred, psf, rows, cols, params = {}) {
  return prepareWienerFilter(psf, rows, cols)(blurred, params.K ?? 1e-3);
}

function allPositiveZeros(plane) {
  for (let i = 0; i < plane.length; i++) if (!Object.is(plane[i], 0)) return false;
  return true;
}

export function prepareWienerFilter(psf, rows, cols) {
  const N = rows * cols;
  validateImage(psf, N, 'PSF');
  const transform = createFFT2DTransform(rows, cols);
  const H = prepareRealTransfer(psf, rows, cols, transform);
  let realResponse;
  return function restore(blurred, K, workspace) {
    const error = regularizationError(K);
    if (error) throw new RangeError(error);
    validateImage(blurred, N, 'Image');
    const spectrum = sourceSpectrum(blurred, null, rows, cols, transform, workspace);
    // A centered Gaussian can have a purely real response. Only borrow
    // its imaginary plane for the inverse if every bin is exactly +0.
    if (workspace) realResponse ??= allPositiveZeros(H.imag);
    const real = workspace ? new Float64Array(N) : spectrum.real;
    const imag = workspace ? (realResponse ? H.imag : new Float64Array(N)) : spectrum.imag;
    const product = {};
    for (let i = 0; i < N; i++) {
      wienerMultiply(spectrum.real[i], spectrum.imag[i], H.real[i], realResponse ? 0 : H.imag[i], K, product);
      real[i] = product.re;
      imag[i] = product.im;
    }
    return transform(real, imag, true).real;
  };
}

/**
 * Richardson-Lucy deconvolution (maximum-likelihood for Poisson noise).
 * The PSF is normalized to unit sum; the estimate stays non-negative.
 */
export function richardsonLucy(blurred, psf, rows, cols, params = {}) {
  const iterations = params.iterations ?? 25;
  const error = iterationError(iterations);
  if (error) throw new RangeError(error);
  const N = rows * cols;
  const imageScale = validateImage(blurred, N, 'Richardson-Lucy image', true);
  const psfScale = validateImage(psf, N, 'Richardson-Lucy PSF', true);
  if (psfScale === 0) throw new RangeError('Richardson-Lucy PSF must have positive total power');
  const workspace = N <= MAX_REUSABLE_OPTICS_PIXELS ? params.workspace : null;
  const saved = workspace?.richardsonLucy;
  if (params.workspace) params.workspace.richardsonLucy = null;
  if (imageScale === 0) return new Float64Array(N);

  let psfSum = 0, imageSum = 0;
  // prepareRealTransfer copies the centered kernel. Reuse that kernel's
  // storage for the predicted image and correction after the transform.
  const work = new Float64Array(N), observed = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    work[i] = psf[i] / psfScale; psfSum += work[i];
    observed[i] = blurred[i] / imageScale; imageSum += observed[i];
  }
  for (let i = 0; i < N; i++) work[i] /= psfSum;
  // Match the operands in the units used by the iterations. In these
  // units the prediction floor is independent of image brightness.
  const wasm = isWASMFFTAvailable();
  const resume = saved && saved.rows === rows && saved.cols === cols && saved.wasm === wasm &&
    saved.iterations <= iterations && sameSamples(saved.observed, observed) && sameSamples(saved.psf, work);
  const u = resume ? saved.estimate : new Float64Array(N);
  const start = resume ? saved.iterations : 0;
  // A strictly positive start permits recovery at initially dark pixels.
  if (!resume) u.fill(imageSum / N);

  const kernel = workspace && (resume ? saved.psf : work.slice());
  if (start < iterations) {
    const transform = createFFT2DTransform(rows, cols);
    const H = prepareRealTransfer(work, rows, cols, transform);
    const imag = new Float64Array(N);
    for (let it = start; it < iterations; it++) {
      work.set(u);
      applyRealTransferInPlace(work, imag, H, rows, cols, false, transform);
      for (let i = 0; i < N; i++) work[i] = rlRatio(observed[i], work[i]);
      applyRealTransferInPlace(work, imag, H, rows, cols, true, transform);
      for (let i = 0; i < N; i++) u[i] = Math.max(u[i] * work[i], 0);
    }
  }
  // Publish from the finished correction buffer. The worker transfers
  // this buffer, so its unscaled estimate must stay in separate storage.
  if (workspace) workspace.richardsonLucy = { rows, cols, wasm, iterations, observed, psf: kernel, estimate: u };
  for (let i = 0; i < N; i++) work[i] = u[i] * imageScale;
  return work;
}
