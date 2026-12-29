import FFT from 'fft.js';
import { sampledRotation, circularTransformLength, isPow2, validateFFTLength } from './grid.js';

export const NORMALIZE_ROOT_N = 0;  // Divide by √N (symmetric)
export const NORMALIZE_N = 1;       // Divide by N (for IFFT)
export const NORMALIZE_NONE = 2;    // No normalization

/** Scratch for transforms that receive their result channels from the caller. */
export function createFFT1DStaging(dimension) {
  validateFFTLength(dimension);
  return { realIn: new Float64Array(dimension), imagIn: new Float64Array(dimension) };
}

// The JS backend packs interleaved complex samples. KissFFT owns this
// storage inside WASM. Circular products also use these arrays to keep
// the second spectrum alive, regardless of which backend is active.
export function interleavedFFT1DBuffers(workspace) {
  const size = 2 * workspace.realIn.length;
  workspace.input ??= new Float64Array(size);
  workspace.output ??= new Float64Array(size);
  return workspace;
}

/** For operations that consume a temporary spectrum before their next transform.
 * Both backends finish reading the staged input before writing the result. */
export function createInPlaceFFT1DWorkspace(dimension) {
  const staging = createFFT1DStaging(dimension);
  return { ...staging, real: staging.realIn, imag: staging.imagIn };
}

/** Full workspace for callers that reuse the returned channels between frames. */
export function createFFT1DWorkspace(dimension) {
  return {
    ...createFFT1DStaging(dimension),
    real: new Float64Array(dimension), imag: new Float64Array(dimension),
  };
}

// Both FFT backends sum before normalizing. Keep extreme inputs in a range
// where those intermediate sums and the inverse backend's 1/N can be stored.
const SMALL_FFT_SAMPLE = 2 ** -900;
const SMALL_FFT_GAIN = 2 ** 512;
// Packing two independent real signals into one complex FFT can lose the
// smaller one to roundoff. Limit the peak gap to 12 bits, leaving at least
// 41 significand bits before accumulated FFT error. The zeros of a known
// absent channel are restored by the operation without another transform.
const PACKED_CHANNEL_RATIO = 2 ** 12;

// Reflection about zero sends i to pairSum - i (modulo N). A centered
// odd grid has its zero at (N - 1)/2. Visit both ends together so this
// replaces the range scan, including for in-place transforms.
function measureInput(real, imag, centered) {
  const n = real.length;
  const pairSum = centered && (n & 1) ? n - 1 : n;
  let realPeak = 0, imagPeak = 0, hasSmall = false;
  let hermitian = 0, skew = 0;
  for (let i = 0; i <= (n >> 1); i++) {
    const j = pairSum - i === n ? 0 : pairSum - i;
    const a = real[i], b = imag[i], c = real[j], d = imag[j];
    const ar = Math.abs(a), ai = Math.abs(b), cr = Math.abs(c), ci = Math.abs(d);
    realPeak = Math.max(realPeak, ar, cr);
    imagPeak = Math.max(imagPeak, ai, ci);
    if ((ar > 0 && ar < SMALL_FFT_SAMPLE) || (ai > 0 && ai < SMALL_FFT_SAMPLE) ||
        (cr > 0 && cr < SMALL_FFT_SAMPLE) || (ci > 0 && ci < SMALL_FFT_SAMPLE)) hasSmall = true;
    // x + conj(reverse(x)) transforms to twice the real part. The
    // difference supplies twice the imaginary part in either direction.
    hermitian = Math.max(hermitian, Math.abs(a + c), Math.abs(b - d));
    skew = Math.max(skew, Math.abs(a - c), Math.abs(b + d));
  }
  return { pairSum, realPeak, imagPeak, hasSmall, hermitian, skew };
}

// For even lengths the constant and Nyquist terms together have a
// two-sample period. At odd lengths only the constant term is present.
// Compare to fixed representatives so a slow ramp cannot drift unnoticed.
function endpointVariation(samples, limit) {
  const period = samples.length % 2 === 0 ? 2 : 1;
  let peak = 0;
  for (let i = period; i < samples.length; i++) {
    const delta = Math.abs(samples[i] - samples[i % period]);
    if (delta > limit) return delta;
    peak = Math.max(peak, delta);
  }
  return peak;
}

function needsSeparateChannels(real, imag, peak, smaller) {
  if (smaller === 0) return false;
  const limit = peak / PACKED_CHANNEL_RATIO;
  if (smaller < limit) return true;

  // A mask can remove the entire constant or alternating part of one
  // channel. A packed transform can then leave only the other channel's
  // roundoff, or bury a genuine weak variation. Separate these transforms
  // without thresholding any samples. Two exact endpoint signals can
  // still share writeEndpointModes.
  const realChange = endpointVariation(real, limit);
  const imagChange = endpointVariation(imag, limit);
  if (realChange === 0 && imagChange === 0) return false;
  return realChange <= limit || imagChange <= limit;
}

function prepareFFTRange(real, imag, workspace, independent, profile) {
  if (!profile) return null;
  const { realPeak, imagPeak, hasSmall } = profile;
  const n = real.length;
  // For a chirp convolution, Parseval bounds the sum of the absolute
  // spectral products by M times the product of the two input norms.
  const headroom = isPow2(n) ? 2 * n : 4 * circularTransformLength(n) ** 2;
  const upper = Number.MAX_VALUE / headroom;
  const peak = Math.max(realPeak, imagPeak);
  const smaller = Math.min(realPeak, imagPeak);
  const separate = independent && needsSeparateChannels(real, imag, peak, smaller);
  if (!Number.isFinite(peak) || (!hasSmall && peak <= upper && !separate)) return null;
  const split = hasSmall && peak >= SMALL_FFT_SAMPLE;
  const weak = split ? { real: new Float64Array(n), imag: new Float64Array(n) } : null;
  const gain = peak > upper ? 1 / (2 * headroom) : hasSmall && !split ? SMALL_FFT_GAIN : 1;
  // Independent channels share the same FFT scratch, including its chirp
  // plan. Allocate the pair of uncombined time signals only when needed.
  const staged = independent
    ? (workspace.filterBands ??= { realIn: new Float64Array(n), imagIn: new Float64Array(n) })
    : workspace;
  const { realIn, imagIn } = staged;
  for (let i = 0; i < n; i++) {
    const r = real[i], b = imag[i];
    if (weak && Math.abs(r) < SMALL_FFT_SAMPLE) {
      weak.real[i] = r * SMALL_FFT_GAIN;
      realIn[i] = 0;
    } else {
      realIn[i] = r * gain;
    }
    if (weak && Math.abs(b) < SMALL_FFT_SAMPLE) {
      weak.imag[i] = b * SMALL_FFT_GAIN;
      imagIn[i] = 0;
    } else {
      imagIn[i] = b * gain;
    }
  }
  return { gain, weak, real: realIn, imag: imagIn };
}

export function restoreIndependentChannels1D({ real, imag, gain, weak, weakGain }, destination) {
  for (let i = 0; i < real.length; i++) {
    destination.real[i] = real[i] / gain + (weak ? weak.real[i] / weakGain : 0);
    destination.imag[i] = imag[i] / gain + (weak ? weak.imag[i] / weakGain : 0);
  }
}

// Constant and alternating samples occupy only self-conjugate bins. Their
// other bins must be exact zeros: small errors acquire arbitrary phase in
// the complex cepstrum, and can dominate an autoscaled Hilbert plot.
function writeEndpointModes(realIn, imagIn, origin, divisor, { real, imag }) {
  const n = realIn.length;
  const period = n % 2 === 0 ? 2 : 1;
  for (let j = period; j < n; j++) {
    if (realIn[j] !== realIn[j - period] || imagIn[j] !== imagIn[j - period]) return false;
  }
  const ar = realIn[origin], ai = imagIn[origin];
  const br = realIn[origin + 1], bi = imagIn[origin + 1];
  if (!Number.isFinite(ar + br) || !Number.isFinite(ai + bi)) return false;
  const scale = n / (2 * divisor);
  real.fill(0);
  imag.fill(0);
  real[origin] = (ar + br) * scale;
  imag[origin] = (ai + bi) * scale;
  if (period === 2) {
    const nyquist = (origin + n / 2) % n;
    real[nyquist] = (ar - br) * scale;
    imag[nyquist] = (ai - bi) * scale;
  }
  return true;
}

// A shifted pulse selects one Fourier matrix column. The sample at the
// origin adds the same value to every bin. Apply it after the rotation
// so a weak sample survives when a component vanishes.
function writeFourierColumn(realIn, imagIn, index, origin, divisor, inverse, { real, imag }) {
  const n = real.length;
  const dcReal = realIn[origin], dcImag = imagIn[origin];
  // A pulse half a period later adds in even bins and subtracts in odd
  // bins. Combine the amplitudes before rotating to retain exact nulls.
  const other = index + n / 2;
  const onGrid = Number.isInteger(other) && other < n;
  const br = onGrid ? realIn[other] : 0, bi = onGrid ? imagIn[other] : 0;
  const paired = br !== 0 || bi !== 0;
  const evenR = realIn[index] + br, evenI = imagIn[index] + bi;
  const oddR = realIn[index] - br, oddI = imagIn[index] - bi;
  if (![evenR, evenI, oddR, oddI, dcReal, dcImag].every(Number.isFinite)) return false;
  const step = ((inverse ? index - origin : origin - index) + n) % n;
  // The radix-two FFT already preserves these axes. It is faster unless
  // a short period fills at least eight copies. A separate DC term can
  // be lost in a rotation, so add it separately at any length.
  if (dcReal === 0 && dcImag === 0 && isPow2(n) && step % 8 !== 0) return false;
  const first = ((-origin * step) % n + n) % n;
  let phase = first, count = 0;
  do {
    const [c, s] = sampledRotation(phase, n);
    const odd = (count - origin) & 1;
    const ar = odd ? oddR : evenR, ai = odd ? oddI : evenI;
    real[count] = (ar * c - ai * s + dcReal) / divisor;
    imag[count] = (ar * s + ai * c + dcImag) / divisor;
    count++;
    phase += step;
    if (phase >= n) phase -= n;
  } while (phase !== first || (paired && count % 2));
  for (let filled = count; filled < n; filled *= 2) {
    const end = Math.min(filled, n - filled);
    real.copyWithin(filled, 0, end);
    imag.copyWithin(filled, 0, end);
  }
  return true;
}

// The reciprocal endpoint case is exact too. A pure DC spectrum gives
// identical samples, or two alternating levels with Nyquist present.
// Chirp roundoff between equivalent positions can otherwise turn a flat
// detector image into full-scale contrast when it is range-quantized.
function writeSimpleSamples(realIn, imagIn, origin, divisor, inverse, { real, imag }) {
  const n = realIn.length;
  const nyquist = n % 2 ? -1 : (origin + n / 2) % n;
  const ar = realIn[origin], ai = imagIn[origin];
  const br = nyquist < 0 ? 0 : realIn[nyquist], bi = nyquist < 0 ? 0 : imagIn[nyquist];
  let pulse = -1;
  for (let i = 0; i < n; i++) {
    if (i === origin || i === nyquist || (realIn[i] === 0 && imagIn[i] === 0)) continue;
    if (br !== 0 || bi !== 0) return false;
    if (pulse < 0) pulse = i;
    else if (i - pulse !== n / 2) return false;
  }
  if (pulse >= 0) {
    return writeFourierColumn(realIn, imagIn, pulse, origin, divisor, inverse, { real, imag });
  }
  if (!Number.isFinite(ar + br) || !Number.isFinite(ai + bi)) return false;
  if (br === 0 && bi === 0) {
    real.fill(ar / divisor);
    imag.fill(ai / divisor);
  } else {
    const evenR = (ar + br) / divisor, evenI = (ai + bi) / divisor;
    const oddR = (ar - br) / divisor, oddI = (ai - bi) / divisor;
    for (let i = 0; i < n; i++) {
      const odd = (i - origin) & 1;
      real[i] = odd ? oddR : evenR;
      imag[i] = odd ? oddI : evenI;
    }
  }
  return true;
}

// Try short periods only. Two candidate periods fit in the first 128
// samples. After that, a mismatch rules out any other candidate too:
// shifting the mismatched pair back by that period would have matched.
function shortPeriod(real, imag) {
  const n = real.length;
  const limit = Math.min(64, Math.floor(n / 2));
  for (let p = 3; p <= limit; p++) {
    if (n % p) continue;
    let i = p;
    while (i < n && real[i] === real[i - p] && imag[i] === imag[i - p]) i++;
    if (i === n) {
      for (let k = 0; k < p; k++) {
        if (!Number.isFinite(real[k]) || !Number.isFinite(imag[k])) return 0;
      }
      return p;
    }
    if (i >= 2 * limit) break;
  }
  return 0;
}

/**
 * Each client owns its transform plans. The desktop can start loading Wasm on
 * first use. A standalone engine selects one implementation at construction.
 * onRadix2 records actual backend calls, including Bluestein's inner transforms.
 */
export function createFourierKernel({ start, getWasm, onRadix2 } = {}) {
  const fftCache = new Map();
  function getFFTInstance(size) {
    let fft = fftCache.get(size);
    if (!fft) {
      fft = new FFT(size);
      if (fftCache.size >= 8) fftCache.delete(fftCache.keys().next().value);
      fftCache.set(size, fft);
    }
    return fft;
  }

  /**
   * Compute a 1D FFT with the requested centering, direction and normalization.
   * A full workspace reuses its result channels. A separate destination owns its
   * results and permits a staging-only workspace. Callers may fill realIn/imagIn
   * directly. Treat this scratch as consumed after a transform.
   * Omitting the workspace gives this call independently owned result arrays.
   * A display or editable Fourier operation can opt out of transforming a
   * signal with undefined or infinite samples. The normal input scan checks
   * both channels before any transform writes to the destination.
   * @returns {{ real: Float64Array, imag: Float64Array } | null} Null only
   * when requireFiniteInput is set and at least one input is nonfinite.
   */
  function computeFFT1D(real, imaginary, zeroCentered, inverse, normalization = NORMALIZE_ROOT_N, workspace = createFFT1DWorkspace(real.length), destination = workspace, { requireFiniteInput = false } = {}) {
    return computeFFT(real, imaginary, zeroCentered, inverse, normalization, workspace, destination, false, requireFiniteInput);
  }

  /** For peak-normalized filters, retain relative bin sizes and phases even if
   * the physical unitary spectrum would overflow or round away a nonzero bin. */
  function computeRelativeSpectrum1D(real, imag, zeroCentered, workspace) {
    return computeFFT(real, imag, zeroCentered, false, NORMALIZE_ROOT_N, workspace, workspace, true);
  }

  // Keep validation, backend startup and the range scan common to all FFT users.
  function prepareTransformInput(real, imag, zeroCentered, workspace, destination) {
    const n = real.length;
    validateFFTLength(n);
    if (imag.length !== n) {
      throw new Error(`Real and imaginary arrays must have the same length (got ${n} and ${imag.length})`);
    }
    if (workspace.realIn.length !== n || workspace.imagIn.length !== n ||
        destination.real?.length !== n || destination.imag?.length !== n) {
      throw new Error('FFT workspace dimension mismatch.');
    }
    if (n === 1) return null;
    start?.();
    return measureInput(real, imag, zeroCentered);
  }

  /**
   * Forward FFT for a real kernel applied independently to both channels.
   * If packing is safe, leave one complex spectrum in workspace and return
   * null. Otherwise finish each nonzero component as a real transform and
   * return its scaled samples. All components reuse the same FFT plan.
   */
  function independentFFT1D(real, imag, zeroCentered, normalization, workspace, destination, finishChannel, options) {
    const profile = prepareTransformInput(real, imag, zeroCentered, workspace, destination);
    const bands = prepareFFTRange(real, imag, workspace, true, profile);
    if (!bands) {
      transformFFT(real, imag, workspace, workspace, zeroCentered, false, normalization, profile);
      return null;
    }
    bands.weakGain = SMALL_FFT_GAIN;
    for (const band of bands.weak ? [bands, bands.weak] : [bands]) {
      for (const samples of [band.real, band.imag]) {
        if (!samples.some(v => v !== 0)) continue;
        workspace.realIn.set(samples);
        workspace.imagIn.fill(0);
        transformFFT(workspace.realIn, workspace.imagIn, workspace, workspace, zeroCentered, false, normalization);
        finishChannel(workspace, samples, zeroCentered, options);
      }
    }
    return bands;
  }

  function filterChannel(workspace, samples, zeroCentered, { applyMask, maskParams }) {
    applyMask(workspace, zeroCentered, maskParams);
    computeFFT1D(workspace.real, workspace.imag, zeroCentered, true, NORMALIZE_ROOT_N, workspace);
    samples.set(workspace.real);
  }

  /**
   * Apply a Hermitian frequency mask to a complex signal. The impulse response
   * must be real, so the real and imaginary channels can be filtered separately.
   * Normally writes destination and returns null. When one component could
   * swamp the other, overflow or underflow, return the filtered bands for the caller to
   * combine in the time domain (e.g. f + i·H(f) can stay finite even if H(f)
   * alone would overflow). An optional immutable frame identifies samples
   * that stay fixed while the user edits the mask. Array storage alone
   * cannot identify such a frame because editors recycle their buffers.
   */
  function filterFFT1D(real, imag, zeroCentered, workspace, destination, applyMask, maskParams, frame, onSpectrum) {
    const cached = frame && workspace.filterSpectra?.get(frame);
    if (cached && cached.wasm === Boolean(getWasm?.())) {
      workspace.real.set(cached.real);
      workspace.imag.set(cached.imag);
    } else {
      const bands = independentFFT1D(real, imag, zeroCentered, NORMALIZE_ROOT_N,
        workspace, destination, filterChannel, { applyMask, maskParams });
      if (bands) return bands;
      if (frame) {
        // The first visit marks the input. Only a repeat earns two private
        // channels. A live source changing every frame needs neither copy.
        workspace.filterSpectra ??= new WeakMap();
        workspace.filterSpectra.set(frame, cached === undefined ? null : {
          real: workspace.real.slice(), imag: workspace.imag.slice(), wasm: Boolean(getWasm?.()),
        });
      }
    }
    // This is the complete unitary spectrum only on the combined path.
    // A view may copy its magnitudes synchronously before the mask overwrites it.
    onSpectrum?.(workspace.real, workspace.imag, zeroCentered);
    applyMask(workspace, zeroCentered, maskParams);
    computeFFT1D(workspace.real, workspace.imag, zeroCentered, true, NORMALIZE_ROOT_N, workspace, destination);
    return null;
  }

  function computeFFT(real, imag, zeroCentered, inverse, normalization, workspace, destination, retainRelativeScale, requireFiniteInput) {
    const profile = prepareTransformInput(real, imag, zeroCentered, workspace, destination);
    if (requireFiniteInput) {
      // A one-sample transform skips the range scan. Check components
      // separately so adding two finite peaks cannot cause a false alarm.
      const valid = profile
        ? Number.isFinite(profile.realPeak) && Number.isFinite(profile.imagPeak)
        : Number.isFinite(real[0]) && Number.isFinite(imag[0]);
      if (!valid) return null;
    }
    const range = prepareFFTRange(real, imag, workspace, false, profile);
    if (!range) return transformFFT(real, imag, workspace, destination, zeroCentered, inverse, normalization, profile);
    const dimension = real.length;
    const { realIn, imagIn } = workspace;
    const { real: resultReal, imag: resultImag } = destination;
    // Finish each band in Float64 before recombining or writing a narrow output.
    const primary = retainRelativeScale && !range.weak ? destination : { real: new Float64Array(dimension), imag: new Float64Array(dimension) };
    transformFFT(realIn, imagIn, workspace, primary, zeroCentered, inverse, normalization);
    const { gain, weak } = range;
    if (retainRelativeScale && !weak) return { real: primary.real, imag: primary.imag };
    if (weak) {
      transformFFT(weak.real, weak.imag, workspace, weak, zeroCentered, inverse, normalization);
    }
    if (retainRelativeScale) {
      // Retain one power of two per bin. A strong component can cancel at a
      // frequency where the weak band alone supplies the phase.
      const exponents = new Int16Array(dimension);
      const strongExponent = -Math.log2(gain);
      for (let i = 0; i < dimension; i++) {
        // Use weak-band units whenever conversion of the primary is safe.
        if (Math.max(Math.abs(primary.real[i]), Math.abs(primary.imag[i])) <= (2 ** 500) * gain) {
          resultReal[i] = primary.real[i] * (SMALL_FFT_GAIN / gain) + weak.real[i];
          resultImag[i] = primary.imag[i] * (SMALL_FFT_GAIN / gain) + weak.imag[i];
          exponents[i] = -512;
        } else {
          resultReal[i] = primary.real[i] + weak.real[i] * (gain / SMALL_FFT_GAIN);
          resultImag[i] = primary.imag[i] + weak.imag[i] * (gain / SMALL_FFT_GAIN);
          exponents[i] = strongExponent;
        }
      }
      return { real: resultReal, imag: resultImag, exponents };
    }
    for (let i = 0; i < dimension; i++) {
      const re = primary.real[i] / gain, im = primary.imag[i] / gain;
      resultReal[i] = weak ? re + weak.real[i] / SMALL_FFT_GAIN : re;
      resultImag[i] = weak ? im + weak.imag[i] / SMALL_FFT_GAIN : im;
    }
    return { real: resultReal, imag: resultImag };
  }

  // Bluestein's identity: exp(-2πijk/N) = c[j] c[k] conj(c[k-j]),
  // where c[j] = exp(-πij²/N). Include both signs of k-j in the kernel.
  function prepareChirp(n) {
    const m = circularTransformLength(n);
    const fft = createInPlaceFFT1DWorkspace(m);
    const cos = new Float64Array(n), sin = new Float64Array(n);
    for (let j = 0; j < n; j++) {
      // The exact integer remainder keeps the trigonometric argument small.
      const angle = -Math.PI * ((j * j) % (2 * n)) / n;
      cos[j] = Math.cos(angle);
      sin[j] = Math.sin(angle);
      fft.real[j] = cos[j];
      fft.imag[j] = -sin[j];
      if (j > 0) {
        fft.real[m - j] = cos[j];
        fft.imag[m - j] = -sin[j];
      }
    }
    const kernel = { real: new Float64Array(m), imag: new Float64Array(m) };
    transformRadix2(fft.real, fft.imag, fft, kernel, false, false, NORMALIZE_NONE);
    return { fft, cos, sin, kernel };
  }

  function transformFFT(realIn, imagIn, workspace, destination, zeroCentered, inverse, normalization, profile) {
    const n = realIn.length;
    // At lengths one and two every index is self-paired. The native
    // sum/difference already keeps the real and imaginary parts separate.
    if (n <= 2) return transformRadix2(realIn, imagIn, workspace, destination, zeroCentered, inverse, normalization);
    // Scaled bands need their own measurements, taken before either input changes.
    const { hermitian, skew, realPeak, imagPeak, pairSum } = profile ?? measureInput(realIn, imagIn, zeroCentered);
    const realOnly = imagPeak === 0;
    const imagOnly = realPeak === 0;
    if (realOnly && imagOnly) {
      destination.real.fill(0);
      destination.imag.fill(0);
      return { real: destination.real, imag: destination.imag };
    }
    if (!Number.isFinite(hermitian + skew)) {
      return transformCore(realIn, imagIn, workspace, destination, zeroCentered, inverse, normalization);
    }
    const weakReal = hermitian < skew;
    const smaller = Math.min(hermitian, skew);
    let weak;
    if (smaller > 0 && smaller < Math.max(hermitian, skew) / PACKED_CHANNEL_RATIO) {
      // A second transform uses the same FFT plan. The peak ratio chooses
      // how to compute a nonzero component, never whether to discard it.
      weak = workspace.reflection ??= { real: new Float64Array(n), imag: new Float64Array(n) };
      const sign = weakReal ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const j = pairSum - i === n ? 0 : pairSum - i;
        weak.real[i] = (realIn[i] + sign * realIn[j]) * 0.5;
        weak.imag[i] = (imagIn[i] - sign * imagIn[j]) * 0.5;
      }
    }

    const result = transformCore(realIn, imagIn, workspace, destination, zeroCentered, inverse, normalization);
    if (!hermitian) result.real.fill(0);
    if (!skew) result.imag.fill(0);
    if (weak) {
      // Circular products reuse the JS interleaved buffers as the second
      // spectrum. Preserve the completed channel across the next FFT.
      const strong = weakReal ? result.imag : result.real;
      const aliasesScratch = workspace.input && !getWasm?.() && (
        strong.buffer === workspace.input.buffer || strong.buffer === workspace.output.buffer
      );
      if (aliasesScratch) (weak.saved ??= new Float64Array(n)).set(strong);
      transformCore(weak.real, weak.imag, workspace, weak, zeroCentered, inverse, normalization);
      if (aliasesScratch) strong.set(weak.saved);
      if (weakReal) result.real.set(weak.real);
      else result.imag.set(weak.imag);
    }
    if (realOnly || imagOnly) {
      // Enforce conjugate (or negative conjugate) pairs, including the
      // self-paired DC and even-length Nyquist bins. A later inverse can
      // then recognize the missing channel exactly.
      const even = realOnly ? result.real : result.imag;
      const odd = realOnly ? result.imag : result.real;
      for (let i = 0; i <= (n >> 1); i++) {
        const j = pairSum - i === n ? 0 : pairSum - i;
        if (i === j) odd[i] = 0;
        else {
          even[i] = even[j] = (even[i] + even[j]) * 0.5;
          const value = (odd[i] - odd[j]) * 0.5;
          odd[i] = value;
          odd[j] = value === 0 ? 0 : -value;
        }
      }
    }
    return result;
  }

  // Repeating P samples M times cancels all bins except multiples of M.
  // Use the same FFT on one period and apply the original normalization.
  function writeRepeatedSamples(realIn, imagIn, origin, divisor, inverse, workspace, { real, imag }) {
    const p = shortPeriod(realIn, imagIn);
    if (!p) return false;
    const n = realIn.length, copies = n / p;
    if (workspace.period?.real.length !== p) workspace.period = createInPlaceFFT1DWorkspace(p);
    const block = workspace.period;
    for (let i = 0; i < p; i++) {
      const source = (i + origin) % p;
      block.real[i] = realIn[source];
      block.imag[i] = imagIn[source];
    }
    computeFFT1D(block.real, block.imag, false, inverse, NORMALIZE_NONE, block);
    real.fill(0);
    imag.fill(0);
    const scale = copies / divisor;
    for (let k = 0; k < p; k++) {
      const bin = (origin + k * copies) % n;
      real[bin] = block.real[k] * scale;
      imag[bin] = block.imag[k] * scale;
    }
    return true;
  }

  function transformCore(realIn, imagIn, workspace, destination, zeroCentered, inverse, normalization) {
    const n = realIn.length;
    const origin = zeroCentered ? Math.floor(n / 2) : 0;
    const divisor = normalization === NORMALIZE_N ? n : normalization === NORMALIZE_ROOT_N ? Math.sqrt(n) : 1;
    const { real, imag } = destination;
    if (writeEndpointModes(realIn, imagIn, origin, divisor, destination)
      || writeSimpleSamples(realIn, imagIn, origin, divisor, inverse, destination)
      || writeRepeatedSamples(realIn, imagIn, origin, divisor, inverse, workspace, destination)) return { real, imag };
    if (isPow2(n)) return transformRadix2(realIn, imagIn, workspace, destination, zeroCentered, inverse, normalization);

    // Conjugating the input and output lets either direction reuse one kernel.
    if (workspace.chirp?.cos.length !== n) workspace.chirp = prepareChirp(n);
    const { fft, cos, sin, kernel } = workspace.chirp;
    const sign = inverse ? -1 : 1;
    for (let j = 0; j < n; j++) {
      const i = (j + origin) % n;
      const re = realIn[i], im = sign * imagIn[i];
      fft.real[j] = re * cos[j] - im * sin[j];
      fft.imag[j] = re * sin[j] + im * cos[j];
    }
    fft.real.fill(0, n);
    fft.imag.fill(0, n);
    transformRadix2(fft.real, fft.imag, fft, fft, false, false, NORMALIZE_NONE);
    for (let k = 0; k < fft.real.length; k++) {
      const ar = fft.real[k], ai = fft.imag[k];
      const br = kernel.real[k], bi = kernel.imag[k];
      fft.real[k] = ar * br - ai * bi;
      fft.imag[k] = ar * bi + ai * br;
    }
    transformRadix2(fft.real, fft.imag, fft, fft, false, true, NORMALIZE_N);
    for (let k = 0; k < n; k++) {
      const i = (k + origin) % n;
      real[i] = (fft.real[k] * cos[k] - fft.imag[k] * sin[k]) / divisor;
      imag[i] = sign * (fft.real[k] * sin[k] + fft.imag[k] * cos[k]) / divisor;
    }
    return { real, imag };
  }

  function transformRadix2(realIn, imagIn, workspace, destination, zeroCentered, inverse, normalization) {
    const { real: resultReal, imag: resultImag } = destination;
    const dimension = realIn.length;
    // Both directions and every normalization are the identity at length one.
    // The singleton path also avoids starting WASM or asking fft.js for size one.
    if (dimension === 1) {
      const im = imagIn[0];
      resultReal[0] = realIn[0];
      resultImag[0] = im;
      return { real: resultReal, imag: resultImag };
    }
    const half = zeroCentered ? dimension / 2 : 0;
    // Both backends produce an unscaled forward DFT and a 1/N inverse.
    let divisor = 1, gain = 1;
    if (inverse) {
      if (normalization === NORMALIZE_ROOT_N) gain = Math.sqrt(dimension);
      else if (normalization === NORMALIZE_NONE) gain = dimension;
    } else {
      if (normalization === NORMALIZE_ROOT_N) divisor = Math.sqrt(dimension);
      else if (normalization === NORMALIZE_N) divisor = dimension;
    }

    const wasmModule = getWasm?.();
    if (!wasmModule) {
      // DANGEROUS ALTERNATIVE CODEPATH: synchronous callers can run before
      // lazy WASM initialization finishes. Retain fft.js until all callers
      // have an explicit async readiness boundary.
      onRadix2?.('fft.js');
      const fft = getFFTInstance(dimension);
      const { input, output } = interleavedFFT1DBuffers(workspace);
      // On a power-of-two grid, XOR with half swaps the two equal halves.
      // Pack/unpack in the requested order so the JS path needs no extra
      // array pass to center or normalize. Round a narrow destination last.
      for (let i = 0; i < dimension; i++) {
        const j = i ^ half;
        input[2 * i] = realIn[j];
        input[2 * i + 1] = imagIn[j];
      }
      if (inverse) fft.inverseTransform(output, input);
      else fft.transform(output, input);

      for (let i = 0; i < dimension; i++) {
        const j = 2 * (i ^ half);
        resultReal[i] = (output[j] / divisor) * gain;
        resultImag[i] = (output[j + 1] / divisor) * gain;
      }
      return { real: resultReal, imag: resultImag };
    }

    // Read and write in centered order during the existing WASM copies.
    // Normalize in double precision before writing a narrow destination.
    onRadix2?.('kissfft');
    wasmModule.fft1DSync(realIn, imagIn, resultReal, resultImag, inverse, { half, divisor, gain });
    return { real: resultReal, imag: resultImag };
  }


  return { computeFFT1D, computeRelativeSpectrum1D, independentFFT1D, filterFFT1D,
    clear: () => fftCache.clear() };
}
