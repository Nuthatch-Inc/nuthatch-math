/** Scaled reciprocal. Chirplet deliberately maps the singular sample 0 to 0. */
export function complexReciprocalInto(real, imag, outReal, outImag) {
  for (let i = 0; i < outReal.length; i++) {
    const re = real[i], im = imag[i], scale = Math.max(Math.abs(re), Math.abs(im));
    if (scale === 0) { outReal[i] = 0; outImag[i] = 0; continue; }
    if (!Number.isFinite(scale)) {
      // An infinite magnitude fixes the reciprocal magnitude at zero. Preserve
      // the direction of each known component, including the conjugate's sign.
      const infinite = Math.abs(re) === Infinity || Math.abs(im) === Infinity;
      outReal[i] = infinite || re === 0 ? Math.sign(re) * 0 : NaN;
      outImag[i] = infinite || im === 0 ? -Math.sign(im) * 0 : NaN;
      continue;
    }
    const r = re / scale, j = im / scale, denominator = r * r + j * j;
    outReal[i] = (r / denominator) / scale;
    outImag[i] = (-j / denominator) / scale;
  }
}
