/** Principal square roots into caller-owned arrays; supports in-place output.
 * Compute the larger component from a scaled magnitude, and recover the small
 * component from 2*u*v = b. This avoids cancellation in |z|-|Re(z)|, overflow
 * in |z|+|Re(z)|, and trig rounding at the negative-real branch cut.
 * Exact negative real inputs select the positive imaginary root.
 */
export function principalSquareRootInto(real, imag, outReal, outImag) {
  for (let i = 0; i < outReal.length; i++) {
    const a = real[i], b = imag[i];
    if (b === 0) {
      outReal[i] = a < 0 ? 0 : Math.sqrt(a);
      outImag[i] = a < 0 ? Math.sqrt(-a) : 0;
      continue;
    }
    if (Math.abs(b) === Infinity) {
      outReal[i] = Infinity; outImag[i] = b;
      continue;
    }
    if (Math.abs(a) === Infinity && Number.isFinite(b)) {
      outReal[i] = a > 0 ? Infinity : 0;
      outImag[i] = a > 0 ? 0 : (b < 0 ? -Infinity : Infinity);
      continue;
    }
    const scale = Math.max(Math.abs(a), Math.abs(b));
    const normalizedReal = a / scale, normalizedImag = b / scale;
    const major = Math.sqrt(scale) * Math.sqrt(
      (Math.hypot(normalizedReal, normalizedImag) + Math.abs(normalizedReal)) / 2
    );
    if (a >= 0) {
      outReal[i] = major;
      outImag[i] = (b / major) / 2;
    } else {
      outReal[i] = (Math.abs(b) / major) / 2;
      outImag[i] = b < 0 ? -major : major;
    }
  }
}
