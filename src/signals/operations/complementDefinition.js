import { binaryExponent, scaleByPowerOfTwo } from '../../math/binaryParts.js';

/** Shared finite-series inverse-filter construction, independent of FFT dimension. */
export function complementOrder(order = 1) {
  if (!Number.isInteger(order) || order < 1 || order > 20) {
    throw new RangeError('Complement order must be a whole number from 1 to 20.');
  }
  return order;
}

/**
 * Write sum_{j=0}^p (1-|F|/M)^j exp(-i arg F).
 * Zero bins have phase zero. An entirely zero spectrum returns zero.
 * The peak is reduced before writing, so outputs may alias their input channels.
 * Existing 1D KissFFT and 2D OpenCV/WASM callers share this one calculation.
 */
export function complementSpectrum(real, imag, order, outReal, outImag, exponents) {
  complementOrder(order);
  const size = real.length;
  if (imag.length !== size || outReal.length !== size || outImag.length !== size) {
    throw new RangeError('Complement spectrum channels must have matching lengths.');
  }
  let peak = 0, needsScaling = !!exponents;
  if (!needsScaling) {
    for (let k = 0; k < size; k++) {
      const magnitude = Math.hypot(real[k], imag[k]);
      peak = Math.max(peak, magnitude);
      if (!Number.isFinite(magnitude) || (magnitude > 0 && magnitude < 2 ** -1021)) needsScaling = true;
    }
  }

  // Extreme bins carry a bounded magnitude for comparison and a local scale
  // for phase. A nonzero bin can supply a phase even if |F|/peak rounds to zero.
  let peakExponent = 0;
  if (needsScaling) {
    peakExponent = -Infinity;
    for (let k = 0; k < size; k++) {
      const scale = Math.max(Math.abs(real[k]), Math.abs(imag[k]));
      if (!Number.isFinite(scale)) throw new RangeError('Complement requires a finite spectrum.');
      if (scale) peakExponent = Math.max(peakExponent, binaryExponent(scale) + (exponents?.[k] ?? 0));
    }
    peak = 0;
    if (peakExponent !== -Infinity) {
      for (let k = 0; k < size; k++) peak = Math.max(peak, scaledMagnitude(k));
    }
  }
  if (peak === 0) {
    outReal.fill(0);
    outImag.fill(0);
    return false;
  }
  function scaledMagnitude(k) {
    const shift = (exponents?.[k] ?? 0) - peakExponent;
    return Math.hypot(scaleByPowerOfTwo(real[k], shift), scaleByPowerOfTwo(imag[k], shift));
  }
  for (let k = 0; k < size; k++) {
    let r = real[k], i = imag[k];
    const magnitude = needsScaling ? scaledMagnitude(k) : Math.hypot(r, i);
    const q = 1 - magnitude / peak;
    let gain = 1;
    for (let j = 0; j < order; j++) gain = 1 + q * gain;
    let norm = magnitude;
    if (needsScaling) {
      const scale = Math.max(Math.abs(r), Math.abs(i));
      if (scale) { r /= scale; i /= scale; }
      norm = Math.hypot(r, i);
    }
    outReal[k] = norm === 0 ? gain : gain * (r / norm);
    outImag[k] = norm === 0 ? 0 : -gain * (i / norm);
  }
  return true;
}

export function complementEquation(input, params = {}, latex = true) {
  const order = complementOrder(params.order);
  return latex ? `\\mathcal C_{${order}}\\left[${input}\\right]` : `ComplementKernel(${input}; order=${order})`;
}

export const COMPLEMENT_NOTE = 'Order sets p. A zero bin has phase 0. If all bins are zero, the filter is zero.';

export const COMPLEMENT_DEFINITION = '\\begin{gathered}F=\\mathcal F_u f\\\\ M=\\max|F|\\\\'
  + 'q=1-|F|/M\\\\'
  + 'H=e^{-\\imagunit\\arg F}\\sum_{j=0}^{p}q^j\\\\'
  + 'C_p(f)=\\mathcal F_u^{-1}[H]\\end{gathered}';
