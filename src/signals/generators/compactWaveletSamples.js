// Filters, support and caches must all use the same valid integer order.
export function compactWaveletOrder(order, minimum = 1) {
  if (!Number.isInteger(order) || order < minimum || order > 10) {
    throw new RangeError(`Compact wavelet order must be an integer from ${minimum} through 10.`);
  }
  return order;
}

const SAMPLES_PER_UNIT = 256;
const REFINEMENTS = 32;

/** Refine the existing peak-normalized compact-wavelet approximation.
 * The dyadic grid makes every source index integral: 2*i - 256*k.
 * Two buffers alternate through the cascade; the final scratch becomes ψ.
 * Extra refinements converge the initial impulse to the scaling function;
 * grid spacing alone does not determine how many iterations are sufficient.
 * The cached table keeps the same support, resolution and peak normalization.
 */
export function compactWaveletSamples(lowPass) {
  const supportLength = lowPass.length - 1;
  const last = SAMPLES_PER_UNIT * supportLength;
  let phi = new Float64Array(last + 1);
  let scratch = new Float64Array(last + 1);
  phi[SAMPLES_PER_UNIT] = 1;

  const refine = (highPass) => {
    scratch.fill(0);
    for (let k = 0; k < lowPass.length; k++) {
      const offset = k * SAMPLES_PER_UNIT;
      const coefficient = highPass
        ? (k % 2 ? -1 : 1) * lowPass[lowPass.length - 1 - k]
        : lowPass[k];
      const weight = Math.SQRT2 * coefficient;
      const end = Math.min(last, Math.floor((last + offset) / 2));
      for (let i = offset / 2; i <= end; i++) {
        scratch[i] += weight * phi[2 * i - offset];
      }
    }
  };
  for (let pass = 0; pass < REFINEMENTS; pass++) {
    refine(false);
    const previous = phi;
    phi = scratch;
    scratch = previous;
  }
  refine(true);
  let peak = 0;
  for (const value of scratch) peak = Math.max(peak, Math.abs(value));
  if (peak > 0) for (let i = 0; i <= last; i++) scratch[i] /= peak;
  return { samples: scratch, support: [0, supportLength] };
}
