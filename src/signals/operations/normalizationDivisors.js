export function normalizationMode(mode = 'energy') {
  if (mode !== 'energy' && mode !== 'peak') throw new RangeError(`Unsupported normalization mode: ${mode}`);
  return mode;
}

// Keep the norm factored so neither its square nor its reciprocal must be representable.
export function normalizationDivisors(real, imag, mode, count = real.length) {
  normalizationMode(mode);
  let scale = 0;
  let sum = 0;
  for (let i = 0; i < count; i++) {
    const sampleScale = Math.max(Math.abs(real[i]), Math.abs(imag[i]));
    if (sampleScale === 0) continue;
    const nextScale = Math.max(scale, sampleScale);
    const previousRatio = scale / nextScale;
    const r = real[i] / nextScale, m = imag[i] / nextScale;
    const previous = sum * previousRatio * previousRatio;
    const next = r * r + m * m;
    sum = mode === 'peak' ? Math.max(previous, next) : previous + next;
    scale = nextScale;
  }
  if (!Number.isFinite(scale)) throw new RangeError('Normalization requires finite input samples.');
  return scale === 0 ? { scale: 1, norm: 1, normSquared: 1 }
    : { scale, norm: Math.sqrt(sum), normSquared: sum };
}

/** Shared buffered normalization; matching input/output channels may alias. */
export function normalizeComplexInto(real, imag, outReal, outImag, mode, count = real.length) {
  const factors = normalizationDivisors(real, imag, mode, count);
  const { scale, norm } = factors;
  for (let i = 0; i < count; i++) {
    outReal[i] = (real[i] / scale) / norm;
    outImag[i] = (imag[i] / scale) / norm;
  }
  return factors;
}
