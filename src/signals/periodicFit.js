import { computeFFT1D, NORMALIZE_N, NORMALIZE_NONE } from './FFT1D.js';
import { rateFitError, supportsRateFit } from './rateFit.js';

// One real channel at a time. A stereo recording can have very different
// levels in its two channels. Independent fits preserve both scales.
export function fitPeriodicChannel(samples, length, centered) {
  const n = samples.length;
  if (!supportsRateFit(n) || !supportsRateFit(length)) throw new RangeError(rateFitError('fourier'));
  let peak = 0;
  for (const x of samples) {
    if (!Number.isFinite(x)) throw new RangeError('Fourier fit needs finite samples.');
    peak = Math.max(peak, Math.abs(x));
  }
  if (n === length) return Float64Array.from(samples);
  // Keep room for the 1/N normalization and half-Nyquist coefficient
  // between FFT calls, even if an entire channel is subnormal.
  const gain = peak > 0 && peak < 2 ** -500 ? 2 ** 512 : 1;
  const input = gain === 1 ? samples : Float64Array.from(samples, value => value * gain);
  // Forward / N gives Fourier series coefficients. The unscaled inverse
  // evaluates the surviving harmonics on the new grid without changing gain.
  const spectrum = computeFFT1D(input, new Float64Array(n), centered, false, NORMALIZE_N);
  const real = new Float64Array(length), imag = new Float64Array(length);
  const inputOrigin = centered ? Math.floor(n / 2) : 0;
  const outputOrigin = centered ? Math.floor(length / 2) : 0;
  const common = Math.min(n, length);
  real[outputOrigin] = spectrum.real[inputOrigin];
  for (let k = 1; 2 * k < common; k++) {
    const from = inputOrigin + k, to = outputOrigin + k;
    const mirror = centered ? outputOrigin - k : length - k;
    real[to] = real[mirror] = spectrum.real[from];
    imag[to] = spectrum.imag[from];
    imag[mirror] = -imag[to];
  }
  if (common % 2 === 0) {
    const k = common / 2;
    if (n < length) {
      // A lone source Nyquist coefficient represents equal ±k harmonics.
      const mirror = centered ? outputOrigin - k : length - k;
      real[outputOrigin + k] = real[mirror] = spectrum.real[centered ? 0 : k] / 2;
    } else {
      // The two harmonics coincide on the shorter grid. Their imaginary
      // parts cancel for a real channel, so retain twice the real part.
      real[centered ? 0 : k] = 2 * spectrum.real[inputOrigin + k];
    }
  }
  const fitted = computeFFT1D(real, imag, centered, true, NORMALIZE_NONE).real;
  for (let j = 0; j < length; j++) {
    const position = (j - outputOrigin) * n;
    // Expanding retains every original harmonic. Preserve exact knots,
    // especially zero crossings consumed by Sign or Invert.
    fitted[j] = length > n && position % length === 0
      ? samples[(n + inputOrigin + position / length) % n] : fitted[j] / gain;
    if (!Number.isFinite(fitted[j])) throw new RangeError('Fourier fit exceeded the numeric range.');
  }
  return fitted;
}
