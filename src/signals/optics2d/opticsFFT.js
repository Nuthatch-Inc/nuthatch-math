import { createLineTransform } from '../../optics.js';
import { computeFFT1D } from '../FFT1D.js';

export { fftshift2D, ifftshift2D, fftFreq } from '../../optics.js';

// Use the same engine, including worker startup, as the 1D editor.
export function createFFT2DTransform(rows, cols) {
  return createLineTransform(computeFFT1D, rows, cols);
}

/** Transform two caller-owned Float64 planes. The inverse divides by rows * cols. */
export function fft2DInPlace(re, im, rows, cols, inverse = false) {
  return createFFT2DTransform(rows, cols)(re, im, inverse);
}

/** Forward 2D DFT, natural order, unnormalized. */
export function fft2DForward(real, imag, rows, cols) {
  return fft2DInPlace(Float64Array.from(real), Float64Array.from(imag), rows, cols);
}

/** Inverse 2D DFT, natural order, normalized by 1/(rows*cols). */
export function fft2DInverse(real, imag, rows, cols) {
  return fft2DInPlace(Float64Array.from(real), Float64Array.from(imag), rows, cols, true);
}
