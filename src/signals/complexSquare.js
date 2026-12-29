/** Complex square into caller-owned arrays; also supports in-place buffers.
 * Factor the difference of squares to preserve cancellation, including when
 * the separate squares would overflow. Finite equal magnitudes cancel exactly.
 * Double the smaller factor before multiplying: avoids overflowing 2*a when
 * a*b is representable and avoids prematurely underflowing a tiny product.
 */
export function complexSquareInto(real, imag, outReal, outImag) {
  for (let i = 0; i < outReal.length; i++) {
    const a = real[i], b = imag[i];
    outReal[i] = Math.abs(a) === Math.abs(b) && Number.isFinite(a)
      ? 0 : (a - b) * (a + b);
    outImag[i] = a === 0 || b === 0 ? 0
      : Math.abs(a) < Math.abs(b) ? (2 * a) * b : a * (2 * b);
  }
}
