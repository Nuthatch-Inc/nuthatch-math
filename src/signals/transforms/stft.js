/**
 * stft.js - Short-Time Fourier Transform (spectrogram core).
 *
 * The bridge transform of the time-frequency family: a 1D signal in, a 2D
 * time-frequency array out. The signal is split into overlapping frames, each
 * frame is tapered by a window and Fourier-transformed, and the frames are
 * stacked. The squared magnitude of the result is the spectrogram.
 *
 *   STFT{f}(m, k) = sum_n f[n] w[n - mH] e^{-i 2pi k (n - mH) / Nfft}
 *
 * where w is the window, H the hop size, and Nfft the transform length.
 */

import { SampleSum } from '../sampleStatistics.js';
import { createRowFFT } from './fftHelpers.js';
import { makeWindow } from '../operations/windowFunctions.js';
import { validateSTFTParameters } from './stftParameters.js';
import { complexSquaredMagnitude } from '../complexRepresentations.js';
import { sampleDomain1D } from '../../grid.js';

/**
 * Compute the STFT of a (possibly complex) signal.
 *
 * @param {Float64Array|number[]} real - Real part of the signal.
 * @param {Float64Array|number[]} [imag] - Imaginary part (defaults to zeros).
 * @param {Object} [opts]
 * @param {number} [opts.windowLength=256] - Samples per frame.
 * @param {number} [opts.hopSize] - Step between frames (default windowLength/4).
 * @param {string} [opts.window='hann'] - Window type (see windowFunctions).
 * @param {number} [opts.fftSize] - Transform length (default nextPow2(windowLength)).
 * @returns {{
 *   real: Float64Array, imag: Float64Array, magnitude: Float64Array,
 *   frames: number, bins: number, hopSize: number, windowLength: number, fftSize: number
 * }} Row-major (frames x bins) complex spectra plus magnitude.
 */
export function computeSTFT(real, imag, opts = {}) {
  const { frames, bins, hopSize, windowLength, spectrum } = prepareSTFTFrames(real, imag, opts);
  const outReal = new Float64Array(frames * bins);
  const outImag = new Float64Array(frames * bins);
  const magnitude = new Float64Array(frames * bins);
  for (let m = 0; m < frames; m++) {
    const spec = spectrum(m);
    const base = m * bins;
    for (let k = 0; k < bins; k++) {
      const re = spec.real[k], im = spec.imag[k];
      outReal[base + k] = re;
      outImag[base + k] = im;
      magnitude[base + k] = Math.hypot(re, im);
    }
  }
  return { real: outReal, imag: outImag, magnitude, frames, bins, hopSize, windowLength, fftSize: bins };
}

// At DC the unnormalized DFT is the sum of the tapered samples.
// A rectangular window keeps every overlapping weight unchanged.
// Slide the exact total only when that costs fewer additions.
function frameSum(samples, weights, rectangular) {
  let last = -Infinity, total;
  const size = weights.length;
  return (start, used) => {
    if (rectangular && used === size && start >= last && start - last < size / 2) {
      for (let i = last; i < start; i++) {
        const old = samples[i], next = samples[i + size];
        if (old === next) continue;
        total.add(-old);
        total.add(next);
      }
    } else {
      total = new SampleSum();
      for (let j = 0; j < used; j++) {
        const value = samples[start + j] * weights[j];
        if (!Number.isFinite(value)) throw new Error('Windowed sample exceeds the numerical range.');
        total.add(value);
      }
    }
    last = used === size ? start : -Infinity;
    return total.value();
  };
}

// One owner for frame boundaries, symmetric tapers, padding and raw DFT.
// Consumers must read each spectrum before computing the next one. The
// spectrogram and chirplet projections can omit the full complex fields.
export function prepareSTFTFrames(real, imag, opts = {}) {
  const { windowLength, hopSize, fftSize, frames, window: windowType, peakReal, peakImag } =
    validateSTFTParameters(real, imag, opts);
  const win = makeWindow(windowType, windowLength);
  const { real: frameReal, imag: frameImag, transform } = createRowFFT(fftSize);
  // A radix-two FFT sums at most windowLength terms over log2(N)
  // stages. Near this roundoff scale, sum directly. Never use the
  // bound to declare a nonzero coefficient zero.
  const bound = Number.EPSILON * windowLength * (1 + Math.log2(fftSize));
  const dcReal = peakReal && frameSum(real, win, windowType === 'rect');
  const dcImag = peakImag && frameSum(imag, win, windowType === 'rect');
  function spectrum(m) {
    const start = m * hopSize;
    // The last FFT left its spectrum in these arrays. Overwrite the
    // active window directly and clear only padding or a missing channel.
    const used = Math.max(0, Math.min(windowLength, real.length - start));
    if (used < fftSize) frameReal.fill(0, used);
    if (!imag || used < fftSize) frameImag.fill(0, imag ? used : 0);
    for (let n = 0; n < used; n++) {
      const idx = start + n;
      frameReal[n] = real[idx] * win[n];
      if (imag) frameImag[n] = imag[idx] * win[n];
    }
    const result = transform();
    if (dcReal && Math.abs(result.real[0]) <= bound * peakReal) result.real[0] = dcReal(start, used);
    if (dcImag && Math.abs(result.imag[0]) <= bound * peakImag) result.imag[0] = dcImag(start, used);
    return result;
  }
  return { frames, bins: fftSize, hopSize, windowLength, spectrum };
}

/** Advance one complete window at a time. Retain input samples across frames. */
export function startSpectrogramProjection(real, imag, opts = {}) {
  const { frames, bins, hopSize, windowLength, spectrum } = prepareSTFTFrames(real, imag, opts);
  const data = new Float64Array(frames * bins);
  const firstSample = sampleDomain1D(real.length, opts.zeroCentered ?? false).min;
  const field = { data, frames, bins, hopSize, windowLength, firstSample, peak: 0 };

  // Windows have the same taper and local Fourier origin. Equal samples
  // therefore give equal power rows. Never compare with a tolerance here.
  // Overlapping frames may already agree over the start of this window.
  let checkedEnd = 0;
  function repeatsPrevious(start) {
    for (let i = Math.max(checkedEnd, start); i < start + windowLength; i++) {
      if (real[i] !== real[i - hopSize] || (imag && imag[i] !== imag[i - hopSize])) return false;
    }
    checkedEnd = start + windowLength;
    return true;
  }

  let next = 0;
  return {
    frames, bins,
    advance() {
      if (next === frames) return field;
      const base = next * bins;
      if (next > 0 && repeatsPrevious(next * hopSize)) {
        // The earlier row also wins any tie for the peak.
        data.copyWithin(base, base - bins, base);
        return ++next === frames ? field : null;
      }
      const spec = spectrum(next);
      for (let k = 0; k < bins; k++) {
        const value = complexSquaredMagnitude(spec.real[k], spec.imag[k]);
        if (!Number.isFinite(value)) throw new Error('Spectrogram power exceeds the numerical range.');
        data[base + k] = value;
        if (value > data[field.peak]) field.peak = base + k;
      }
      return ++next === frames ? field : null;
    },
  };
}

/**
 * Spectrogram: squared magnitude of the STFT, row-major (frames x bins).
 * @returns {{ data: Float64Array, frames: number, bins: number }}
 */
export function computeSpectrogram(real, imag, opts = {}) {
  const projection = startSpectrogramProjection(real, imag, opts);
  let field;
  do { field = projection.advance(); } while (!field);
  return { data: field.data, frames: field.frames, bins: field.bins };
}
