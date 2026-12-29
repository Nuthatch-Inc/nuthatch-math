/**
 * detector.js - Detector (focal-plane array) sampling math: pixel-aperture MTF,
 * area integration / binning, quantization, and additive noise. Models the
 * transfer from a continuous optical image to digital counts.
 *
 *   Pixel-aperture MTF:  MTF_pix(fx,fy) = |sinc(fx w_x) sinc(fy w_y)|
 *     with sinc(x) = sin(pi x)/(pi x) and w the active width.
 *   The presampling MTF is MTF_optics * MTF_pix. Sampling at pitch p
 *   gives a sampling frequency 1/p and an axial Nyquist limit 1/(2p).
 */

import { createRandom } from '../random.js';

export { normalizedSinc as sinc } from '../sincKernel.js';
import { pixelApertureMTF, quantizationRange, quantizedSample } from './detectorSamplingDefinition.js';

/**
 * Pixel-aperture MTF sampled on a centered frequency grid. fxAxis/fyAxis are in
 * cycles/length; pitchX/pitchY give the active widths (the pitches for a
 * full aperture). Returns a row-major
 * Float64Array of length fyAxis.length * fxAxis.length.
 */
export function pixelMTF(fxAxis, fyAxis, pitchX, pitchY = pitchX) {
  const cols = fxAxis.length;
  const rows = fyAxis.length;
  const out = new Float64Array(rows * cols);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      out[r * cols + c] = pixelApertureMTF(fxAxis[c], fyAxis[r], pitchX, pitchY);
    }
  }
  return out;
}

/** Nyquist frequency (cycles/length) for a given pixel pitch. */
export function nyquistFrequency(pitch) {
  return .5 / pitch;
}

/**
 * Area-integrating downsample by integer factor `bin`: each output pixel is the
 * average of a bin x bin block (the pixel-aperture box filter, then sample).
 * Input is row-major rows*cols; output is floor(rows/bin) x floor(cols/bin).
 */
export { binPixels as pixelBinning } from './detectorBinning.js';

/**
 * Quantize to 2^bits levels over [min, max] (full-well to digital number).
 * Values are clipped to range. A caller can reuse its private input
 * plane as the destination once the two limits are known.
 */
export function quantize(data, params = {}, out = new Float64Array(data.length)) {
  if (out.length !== data.length) throw new RangeError('Detector code count must match the input.');
  const bits = params.bits ?? 8;
  let min = params.min;
  let max = params.max;
  if (min == null || max == null) {
    let dataMin = Infinity;
    let dataMax = -Infinity;
    for (let i = 0; i < data.length; i++) {
      if (data[i] < dataMin) dataMin = data[i];
      if (data[i] > dataMax) dataMax = data[i];
    }
    min ??= dataMin;
    max ??= dataMax;
  }
  const q = quantizationRange(bits, min, max);
  for (let i = 0; i < data.length; i++) {
    out[i] = quantizedSample(data[i], q);
  }
  return out;
}

/**
 * Detector noise: Gaussian approximation to shot noise (mean/variance = signal) plus
 * Gaussian read noise (sigma electrons). Deterministic given a seed.
 */
export function addDetectorNoise(signal, params = {}, out = new Float64Array(signal.length)) {
  if (out.length !== signal.length) throw new RangeError('Detector noise requires one output per input sample.');
  const readNoise = params.readNoise ?? 0;
  const seed = params.seed ?? 1;
  const shot = params.shotNoise !== false;
  const rng = createRandom(seed);
  for (let i = 0; i < signal.length; i++) {
    let v = signal[i];
    if (shot && v > 0) {
      // Gaussian approximation to Poisson for the photon count (mean = v, var = v).
      v = v + Math.sqrt(v) * rng.nextGaussian();
    }
    if (readNoise > 0) v += readNoise * rng.nextGaussian();
    out[i] = v;
  }
  return out;
}
