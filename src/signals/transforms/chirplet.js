/**
 * chirplet.js - Fixed chirp-rate chirplet bank.
 *
 * A chirplet atom is a windowed chirp: a Gaussian/Gabor atom that can also
 * shear in time-frequency to follow a sloped (linearly swept) frequency track
 * the STFT cannot. The fixed bank samples a set of chirp rates beta, and for
 * each rate it dechirps the signal and takes an ordinary STFT:
 *
 *   f_beta[n] = f[n] e^{-i pi beta n^2 / N}      (dechirp)
 *   slice_beta = STFT{f_beta}
 *
 * A linear chirp of rate r collapses to a flat horizontal ridge in the slice
 * whose beta matches r, so the bank acts as a chirp-rate detector.
 */

import { sampleDomain1D } from '../../grid.js';
import { createChirpCarrier } from '../generators/chirpCarrier.js';
import { splitHigh } from '../../math/binaryParts.js';
import { computeSTFT, prepareSTFTFrames } from './stft.js';
import { makeWindow } from '../operations/windowFunctions.js';
import { chirpletDefaults } from './timeFrequencySettings.js';
import { validateSTFTParameters } from './stftParameters.js';

function isZeroSample(real, imag, i) {
  return real[i] === 0 && (!imag || imag[i] === 0);
}

// The development viewer uses storage indices. Signal 1D explicitly selects
// its authored origin. Never rotate the input array before windowing it.
function prepare(real, imag, opts, selectedRate, retainBank) {
  if (!opts || typeof opts !== 'object') throw new Error('Chirplet options must be an object');
  const betaCount = selectedRate == null ? opts.betaCount ?? chirpletDefaults.betaCount : 1;
  const betaMax = selectedRate == null ? opts.betaMax ?? chirpletDefaults.betaMax : Math.abs(selectedRate);
  if (!Number.isInteger(betaCount) || betaCount < 1 || betaCount > 65) {
    throw new Error('Chirp-rate count must be an integer from 1 to 65');
  }
  if (selectedRate != null && !Number.isFinite(selectedRate)) throw new Error('Chirp rate must be finite');
  if (!Number.isFinite(betaMax) || betaMax < 0) throw new Error('Maximum chirp rate must be finite and nonnegative');
  const stftOpts = {
    windowLength: opts.windowLength ?? chirpletDefaults.windowLength,
    hopSize: opts.hopSize,
    window: opts.window ?? chirpletDefaults.window,
    fftSize: opts.fftSize,
  };
  // Keep the conservative budget for projections, even though we now
  // retain only a running maximum/rate/tie map and one FFT frame.
  const retained = retainBank ? betaCount : betaCount === 1 ? 1 : 2;
  const { frames, fftSize: bins, hopSize, windowLength, peakReal, peakImag } =
    validateSTFTParameters(real, imag, stftOpts, retained);
  const N = real.length;
  const { min: firstSample } = sampleDomain1D(N, opts.zeroCentered ?? false);
  if ((betaCount > 1 || selectedRate != null) && !Number.isFinite(betaMax * ((N - 1) / N) * (Math.PI * (N - 1)))) {
    throw new Error('Chirp rate produces a phase outside the numerical range');
  }
  const betas = new Float64Array(betaCount);
  if (betaCount === 1) {
    betas[0] = selectedRate ?? 0;
  } else {
    for (let j = 0; j < betaCount; j++) betas[j] = betaMax * ((2 * j - betaCount + 1) / (betaCount - 1));
  }

  let dr, di;
  const carrier = createChirpCarrier(0);
  function rotate(n, target, c, s) {
    const xr = real[n], xi = imag?.[n] ?? 0;
    dr[target] = xr * c - xi * s;
    di[target] = xr * s + xi * c;
  }
  function channels(beta, packedFrames) {
    if (beta === 0) return { real, imag };
    // The projection chooses its window list once. Every nonzero rate
    // reuses the same destinations, including the positions that stay zero.
    const size = packedFrames ? packedFrames.length * windowLength : N;
    dr ??= new Float64Array(size);
    di ??= new Float64Array(size);
    // On integer coordinates, adding 2N to β adds whole turns. Reduce
    // before squaring the coordinate to preserve the residual of large rates.
    const period = 2 * N;
    const reduced = beta % period;
    const rateHigh = splitHigh(reduced), rateLow = reduced - rateHigh;
    function phase(n) {
      const x = n + firstSample;
      // The STFT array bound keeps x² exact. Its product with the rate can
      // round away part of a turn. Preserve that part through phase reduction.
      const square = x * x, product = reduced * square;
      const high = splitHigh(square), low = square - high;
      const tail = ((rateHigh * high - product) + rateHigh * low + rateLow * high) + rateLow * low;
      return carrier(-(product % period) / N, -tail / N);
    }
    if (packedFrames) {
      // Short bursts can be far apart. Pack their windows consecutively
      // for the STFT, keeping the original coordinate for every phase.
      let target = 0, end = 0;
      for (const m of packedFrames) {
        const start = m * hopSize;
        // Copy an overlap from the preceding window once instead of
        // evaluating the same chirp carrier for every overlapping frame.
        const overlap = Math.max(0, end - start);
        if (overlap) {
          dr.copyWithin(target, target - overlap, target);
          di.copyWithin(target, target - overlap, target);
          target += overlap;
        }
        end = start + windowLength;
        for (let n = start + overlap; n < end; n++, target++) {
          if (isZeroSample(real, imag, n)) continue;
          const { real: c, imag: s } = phase(n);
          rotate(n, target, c, s);
        }
      }
    } else {
      // Opposite coordinates share the exact carrier, even for unrelated
      // complex samples. The negative endpoint on an even grid is unpaired.
      const last = firstSample === 0 ? N - 1 : -firstSample;
      for (let n = 0; n <= last; n++) {
        const other = -2 * firstSample - n;
        const pair = other > n && other < N;
        // Zero input positions stay zero in these private arrays at every rate.
        if (isZeroSample(real, imag, n) && (!pair || isZeroSample(real, imag, other))) continue;
        const { real: c, imag: s } = phase(n);
        rotate(n, n, c, s);
        if (pair) rotate(other, other, c, s);
      }
    }
    return { real: dr, imag: di };
  }
  // Multiplying a real source by the opposite chirp conjugates each
  // window. For a purely imaginary source it gives minus the conjugate.
  // Test both channels exactly. Even a weak second component breaks this.
  const reflection = !peakImag ? 1 : !peakReal ? -1 : 0;
  return { channels, stftOpts, reflection, betas, frames, bins, firstSample, windowLength, hopSize };
}

/**
 * Retain all complex STFT slices for numerical callers.
 * opts extends the STFT options with betaCount (9), betaMax (1) and
 * zeroCentered (false). The default window is Gaussian. The two outer
 * rates are inclusive. A one-rate bank evaluates only the ordinary STFT.
 */
export function computeChirpletBank(real, imag, opts = {}) {
  const { channels, stftOpts, reflection, betas, frames, bins } = prepare(real, imag, opts, null, true);
  const slices = [];
  for (const beta of betas) {
    let result;
    if (reflection && beta > 0) {
      const partner = slices[betas.length - 1 - slices.length];
      result = reflectSlice(partner, bins, reflection);
    } else {
      const input = channels(beta);
      result = computeSTFT(input.real, input.imag, stftOpts);
    }
    slices.push({ beta, magnitude: result.magnitude, real: result.real, imag: result.imag });
  }
  return { slices, betas, frames, bins };
}

// Conjugation reverses frequency within each DFT row. DC stays in
// column zero. All slices remain independently writable by callers.
function reflectSlice(source, bins, sign) {
  const length = source.real.length;
  const real = new Float64Array(length), imag = new Float64Array(length);
  const magnitude = new Float64Array(length);
  for (let base = 0; base < length; base += bins) {
    for (let k = 0; k < bins; k++) {
      const i = base + k, other = base + (k === 0 ? 0 : bins - k);
      real[i] = sign * source.real[other];
      imag[i] = -sign * source.imag[other];
      magnitude[i] = source.magnitude[other];
    }
  }
  return { real, imag, magnitude };
}

// A trial multiplies sample x by exp(-iπβx²/N). If all contributions
// to a window share one |x|, this is a common phase, so no bin can
// distinguish rates. Compare coordinates exactly, never magnitudes.
function projectFixedWindows(real, imag, opts, field) {
  const { frames, bins, firstSample, windowLength, hopSize, magnitude, tied } = field;
  const weights = makeWindow(opts.window, windowLength);
  const varying = new Uint32Array(frames);
  let count = 0, unshifted;
  for (let m = 0; m < frames; m++) {
    const start = m * hopSize;
    const used = Math.min(windowLength, real.length - start);
    let first = -1, pair = false, varies = false;
    for (let j = 0; j < used; j++) {
      const i = start + j;
      if (weights[j] === 0 || isZeroSample(real, imag, i)) continue;
      if (first < 0) first = i;
      else if (first + firstSample === -(i + firstSample)) pair = true;
      else { varies = true; break; }
    }
    if (varies) {
      varying[count++] = m;
      continue;
    }
    const base = m * bins;
    if (pair) {
      // Samples at -x and +x can interfere differently at each bin.
      unshifted ??= prepareSTFTFrames(real, imag, opts);
      const spec = unshifted.spectrum(m);
      for (let k = 0; k < bins; k++) {
        magnitude[base + k] = checkedMagnitude(spec.real[k], spec.imag[k]);
      }
    } else if (first >= 0) {
      const w = weights[first - start];
      const value = checkedMagnitude(real[first] * w, (imag?.[first] ?? 0) * w);
      magnitude.fill(value, base, base + bins);
    }
    tied?.fill(1, base, base + bins);
  }
  return varying.subarray(0, count);
}

function checkedMagnitude(real, imag) {
  const value = Math.hypot(real, imag);
  if (!Number.isFinite(value)) throw new Error('Chirplet magnitude exceeds the numerical range.');
  return value;
}

// The STFT uses the largest sample in each channel to decide when DC
// needs a more accurate sum. Omit only zeros, including between bursts
// and beyond the last complete window, to keep that decision identical.
function canPackWindows(real, imag, varying, { windowLength, hopSize }) {
  if (!varying.length || varying.length * windowLength > real.length / 2) return false;
  let end = 0;
  for (const m of varying) {
    const start = m * hopSize;
    for (let i = end; i < start; i++) if (!isZeroSample(real, imag, i)) return false;
    end = start + windowLength;
  }
  for (let i = end; i < real.length; i++) if (!isZeroSample(real, imag, i)) return false;
  return true;
}

/**
 * Advance one rate per call. Pass a signed selectedRate for one dechirped
 * spectrogram, or omit it to inspect the bank maximum and winning rate.
 * Callers spanning animation frames must retain the original signal.
 */
export function startChirpletProjection(real, imag, opts = {}, selectedRate = null) {
  const { channels, stftOpts, reflection, ...field } = prepare(real, imag, opts, selectedRate, false);
  const { betas, frames, bins } = field;
  if (betas.length > 1) {
    field.ridgeBeta = new Float64Array(frames * bins).fill(betas[0]);
    field.tied = new Uint8Array(frames * bins);
  }
  let j = 0, varying, packedOpts;
  function compete(i, value, beta) {
    if (value > field.magnitude[i]) {
      field.magnitude[i] = value;
      field.ridgeBeta[i] = beta;
      field.tied[i] = 0;
    } else if (value === field.magnitude[i]) {
      // A positive trial may have been seen with its negative partner
      // before an earlier maximizing rate. Preserve the original order.
      if (beta < field.ridgeBeta[i]) field.ridgeBeta[i] = beta;
      field.tied[i] = 1;
    }
  }

  function project(beta) {
    // A negative trial covers both signs. Keep the one-call-per-rate
    // interface for consumers that split work across display frames.
    const paired = reflection && betas.length > 1;
    if (paired && beta > 0) return;
    // A request for just one positive rate must match the corresponding
    // bank slice, including its values at DC and the Nyquist bin.
    const reverse = reflection && beta > 0;
    const packed = beta !== 0 && !!packedOpts;
    const input = channels(reverse ? -beta : beta, packed ? varying : null);
    const stft = prepareSTFTFrames(input.real, input.imag, packed ? packedOpts : stftOpts);
    for (let index = 0; index < varying.length; index++) {
      const m = varying[index];
      const spec = stft.spectrum(packed ? index : m);
      const base = m * bins;
      for (let k = 0; k < bins; k++) {
        // Compare before squaring. Two weak responses can both square to zero.
        const value = checkedMagnitude(spec.real[k], spec.imag[k]);
        const opposite = k === 0 ? 0 : bins - k;
        if (betas.length === 1) {
          field.magnitude[base + (reverse ? opposite : k)] = value;
        } else {
          compete(base + k, value, beta);
          if (paired && beta < 0) compete(base + opposite, value, -beta);
        }
      }
    }
  }

  return {
    frames, bins,
    advance() {
      if (j >= betas.length) return field;
      const beta = betas[j];
      const first = j === 0;
      if (first) {
        field.magnitude = new Float64Array(frames * bins);
        varying = projectFixedWindows(real, imag, stftOpts, field);
        if (beta !== 0 && canPackWindows(real, imag, varying, field)) {
          packedOpts = { ...stftOpts, hopSize: field.windowLength };
        }
      }
      if (varying.length) project(beta);
      // Every zero-span trial is the same transform. Keep the authored
      // rates and their exact tie flags without running that FFT 65 times.
      if (first && betas.length > 1 && betas.at(-1) === 0) {
        field.tied.fill(1);
        j = betas.length;
      } else if (++j < betas.length) return null;
      field.peak = 0;
      for (let i = 1; i < field.magnitude.length; i++) {
        if (field.magnitude[i] > field.magnitude[field.peak]) field.peak = i;
      }
      return field;
    },
  };
}
