/** exp(logMagnitude) × factor, rounding the Cartesian component at range limits. */
export function exponentialComponent(logMagnitude, factor, magnitude) {
  if (factor === 0) return factor;
  if (magnitude > 0 && magnitude < 2 ** -1022) {
    // A rounded subnormal radius can put a component on the wrong side of half an ulp.
    const halfMagnitude = Math.exp(logMagnitude / 2);
    return (halfMagnitude * factor) * halfMagnitude;
  }
  return magnitude === Infinity
    ? Math.sign(factor) * Math.exp(logMagnitude + Math.log(Math.abs(factor)))
    : magnitude * factor;
}

/** Euler's formula, into caller-owned buffers; also used by the 2D array adapter. */
export function complexExponentialInto(real, imag, outReal, outImag) {
  for (let i = 0; i < outReal.length; i++) {
    const a = real[i], b = imag[i], magnitude = Math.exp(a);
    outReal[i] = exponentialComponent(a, Math.cos(b), magnitude);
    outImag[i] = exponentialComponent(a, Math.sin(b), magnitude);
  }
}
