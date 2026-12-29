/** Normalize each nonzero sample independently, preserving its direction. */
export function complexUnitPhasorInto(real, imag, outReal, outImag) {
  for (let i = 0; i < outReal.length; i++) {
    const a = real[i], b = imag[i];
    const scale = Math.max(Math.abs(a), Math.abs(b));
    if (scale === 0) { outReal[i] = 0; outImag[i] = 0; continue; }
    if (!Number.isFinite(scale)) {
      // One infinite coordinate fixes the axis. Two infinities lose their ratio.
      if (Number.isNaN(scale) || (Math.abs(a) === Infinity && Math.abs(b) === Infinity)) {
        outReal[i] = NaN; outImag[i] = NaN;
      } else {
        outReal[i] = Number.isFinite(a) ? Math.sign(a) * 0 : Math.sign(a);
        outImag[i] = Number.isFinite(b) ? Math.sign(b) * 0 : Math.sign(b);
      }
      continue;
    }
    // One scaled component has magnitude one, so the sum of squares
    // lies in [1, 2]. No second rescaling is needed for the norm.
    const x = a / scale, y = b / scale, magnitude = Math.sqrt(x * x + y * y);
    outReal[i] = x / magnitude;
    outImag[i] = y / magnitude;
  }
}
