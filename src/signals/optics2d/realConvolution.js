/** Shared periodic real convolution and adjoint for imaging/restoration. */
import { createFFT2DTransform, ifftshift2D } from './opticsFFT.js';

/** FFT of the centered PSF placed at the origin. Returns { real, imag }. */
export function prepareRealTransfer(psf, rows, cols, transform = createFFT2DTransform(rows, cols)) {
  const shifted = ifftshift2D(psf, rows, cols);
  return transform(shifted, new Float64Array(rows * cols));
}

/** Replace a real image with its convolution or adjoint using one imaginary work plane. */
export function applyRealTransferInPlace(real, imag, H, rows, cols, adjoint = false, transform = createFFT2DTransform(rows, cols)) {
  imag.fill(0);
  transform(real, imag);
  for (let i = 0; i < rows * cols; i++) {
    const fr = real[i], fi = imag[i];
    const hi = adjoint ? -H.imag[i] : H.imag[i];
    real[i] = fr * H.real[i] - fi * hi;
    imag[i] = fr * hi + fi * H.real[i];
  }
  transform(real, imag, true);
  return real;
}

/** Return an independent image, preserving the input image and transfer function. */
export function applyRealTransfer(image, H, rows, cols, adjoint = false, scratch) {
  const real = Float64Array.from(image);
  const imag = scratch?.imag ?? new Float64Array(rows * cols);
  return applyRealTransferInPlace(real, imag, H, rows, cols, adjoint);
}

export function convolveReal(image, centeredKernel, rows, cols) {
  return applyRealTransfer(image, prepareRealTransfer(centeredKernel, rows, cols), rows, cols);
}
