import { analyticSignal, isPow2 } from './fftHelpers.js';

const QUADRATIC_ARRAY_BUDGET_BYTES = 256 * 1024 ** 2;

/** Shared input contract for the Wigner and ambiguity pair-product transforms. */
export function prepareQuadraticInput(real, imag, opts, name) {
  const N = real?.length;
  if (!Number.isSafeInteger(N) || !isPow2(N)) {
    throw new Error(`${name} length must be a power of two, got ${N}`);
  }
  if (imag != null && imag.length !== N) {
    throw new Error('Real and imaginary arrays must have the same length');
  }
  // Direct numerical callers can bypass the calculator's GPU and worker
  // limits. Bound the output planes and linear work before reading samples.
  const planes = name === 'Ambiguity' ? 3 : 1;
  // Wigner time smoothing uses two 16-bin prefix planes plus the
  // running suffix. Include them even when smoothing is disabled.
  const scratch = name === 'Ambiguity' ? 24 * N : 24 * N + 32 * (N + 2);
  const bytes = 8 * (planes * N * N + scratch);
  if (!Number.isSafeInteger(bytes) || bytes > QUADRATIC_ARRAY_BUDGET_BYTES) {
    throw new RangeError(`${name} exceeds the 256 MiB array budget. Use a shorter input.`);
  }
  if (!opts || typeof opts !== 'object' ||
      (opts.useAnalytic !== undefined && typeof opts.useAnalytic !== 'boolean')) {
    throw new Error('useAnalytic must be a boolean when specified');
  }
  const useAnalytic = opts.useAnalytic ?? (imag == null);
  if (useAnalytic && imag != null) {
    throw new Error('Analytic conversion requires real input (imaginary array omitted); disable it to preserve complex input');
  }
  let peak = 0;
  for (let n = 0; n < N; n++) {
    if (!Number.isFinite(real[n]) || (imag != null && !Number.isFinite(imag[n]))) {
      throw new Error(`${name} requires finite numerical samples`);
    }
    peak = Math.max(peak, Math.abs(real[n]), Math.abs(imag?.[n] ?? 0));
  }
  if (peak >= 2 ** 512) {
    throw new RangeError(`${name} exceeds the numerical range. Reduce the input amplitude.`);
  }
  const z = useAnalytic ? analyticSignal(real) : {
    real: Float64Array.from(real),
    imag: imag == null ? new Float64Array(N) : Float64Array.from(imag),
  };
  // For tiny inputs the individual pair products can round to zero
  // even when their sum is representable. Scale the private channels by
  // an exact binary factor and undo its square only after each transform.
  const lift = peak > 0 && peak < 2 ** -480;
  if (lift) for (let n = 0; n < N; n++) {
    z.real[n] *= 2 ** 512;
    z.imag[n] *= 2 ** 512;
  }
  return { real: z.real, imag: z.imag, powerScale: lift ? 2 ** -1024 : 1 };
}
