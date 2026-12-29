/**
 * detectorNPS.js - Noise power spectrum (NPS) and detective quantum efficiency
 * (DQE) for a detector.
 *
 *   NPS(f) = (A_pix / N) * |FFT{ d(x) - dbar }|^2
 *     A_pix = pixel area, N = pixel count. For white noise of variance sigma^2
 *     the NPS is flat with mean A_pix * sigma^2.
 *
 *   DQE(f) = (dbar^2 * MTF^2(f)) / (qbar * NPS(f))
 *     dbar = mean large-area signal, qbar = mean incident quanta per area.
 *     An ideal photon detector has DQE = 1 at all frequencies.
 *
 * Arrays are row-major Float64Arrays of length rows*cols. The NPS summary and
 * MTF use the centered (fftshifted) layout so zero frequency is at the center.
 */

import { isWASMFFTAvailable } from '../FFT1D.js';
import { sameSamples } from './iterationWorkspace.js';
import { fft2DInPlace } from './opticsFFT.js';
import { fftOutputOrigin2D } from '../coordinateOrder2D.js';
import { radialAverage } from './radialAverage.js';
import { detectorNpsParameterError, scaledSpectrumPower } from './detectorNpsDefinition.js';
import { detectorDqeCalibration, detectorDqeValue } from './detectorDqeDefinition.js';

const MIN_NORMAL = 2 ** -1022;

// Use log-space scaling whenever the pixel area or the sample units
// cannot safely be multiplied in ordinary arithmetic.
function pitchFactor(ax, ay, scale, count) {
  const sx = ax * scale, sy = ay * scale;
  const factor = sx * sy / count;
  return sx >= MIN_NORMAL && sy >= MIN_NORMAL && factor >= MIN_NORMAL && Number.isFinite(factor) ? factor : null;
}

function checkedPower(power) {
  if (!Number.isFinite(power)) throw new RangeError('NPS power exceeds the numerical range; rescale the input units');
  return power;
}

// Power is stored before the pitch and origin are applied. Always return
// a separate array, since the worker transfers its output to the editor.
function rescalePower(power, factor, rows, cols, dcX, dcY) {
  const result = new Float64Array(power.length);
  for (let row = 0; row < rows; row++) {
    const start = row * cols;
    const target = ((row + dcY) % rows) * cols;
    for (let col = 0; col < cols; col++) {
      result[target + (col + dcX) % cols] = checkedPower(factor * power[start + col]);
    }
  }
  return result;
}

/** Array callers use conventional FFT order. A desktop Y-axis mode places DC
 * at the displayed origin in bottom-first framebuffer storage. */
export function computeNPSImage(noise, rows, cols, params = {}, zeroCentered = true, yAxisMode, workspace) {
  const error = detectorNpsParameterError(params);
  if (error) throw new RangeError(error);
  if (!Number.isSafeInteger(rows) || rows < 1 || !Number.isSafeInteger(cols) || cols < 1 || noise?.length !== rows * cols) {
    throw new RangeError('NPS requires a matching rectangular noise array');
  }
  const ax = params.pixelPitch ?? 1;
  const ay = params.pixelPitchY ?? ax;
  const N = rows * cols;
  const { x: dcX, y: dcY } = fftOutputOrigin2D(cols, rows, zeroCentered, yAxisMode);
  const prior = workspace?.periodogram;
  if (prior) {
    const factor = pitchFactor(ax, ay, prior.scale, N);
    if (factor && prior.rows === rows && prior.cols === cols &&
        prior.wasm === isWASMFFTAvailable() && sameSamples(prior.source, noise)) {
      return rescalePower(prior.power, factor, rows, cols, dcX, dcY);
    }
    workspace.periodogram = null;
  }
  let min = Infinity, max = -Infinity;
  for (let i = 0; i < N; i++) {
    const value = noise[i];
    if (!Number.isFinite(value)) throw new RangeError('NPS noise samples must be finite');
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  // Removing the mean of a constant field leaves exactly zero in every bin.
  if (min === max) return new Float64Array(N);
  // Any constant affects only DC. Remove a common one-sided background
  // without subtracting a large mean from a small isolated measurement.
  const background = min > 0 ? min : max < 0 ? max : 0;
  const peak = Math.max(max - background, background - min);
  // A power of two changes units without rounding normal sample mantissas.
  const scale = 2 ** Math.min(1023, Math.floor(Math.log2(peak)));
  const fluctuations = new Float64Array(N);
  for (let i = 0; i < N; i++) fluctuations[i] = (noise[i] - background) / scale;

  // The normalized samples are private scratch. Keep the caller's image intact.
  const spec = fft2DInPlace(fluctuations, new Float64Array(N), rows, cols);
  const nps = new Float64Array(N);
  // Fold the sample units into each pitch once. If a factor or a squared
  // magnitude loses precision near zero, combine the units in log space.
  const factor = pitchFactor(ax, ay, scale, N);
  let retain = !!workspace && factor !== null;
  const logScale = Math.log(ax) + Math.log(ay) + 2 * Math.log(scale) - Math.log(N);
  // Dropping DC gives exactly the mean-subtracted spectrum in the other bins.
  for (let row = 0; row < rows; row++) {
    const sourceRow = row * cols;
    const targetRow = ((row + dcY) % rows) * cols;
    for (let col = row === 0 ? 1 : 0; col < cols; col++) {
      const i = sourceRow + col;
      const re = spec.real[i], im = spec.imag[i];
      const squared = re * re + im * im;
      const ordinary = squared >= MIN_NORMAL && Number.isFinite(squared);
      // A reusable worker can overwrite its real scratch with power.
      // If squaring loses a nonzero bin, keep neither plane and use
      // the log-space calculation again on the next edit.
      if (retain) {
        if (!ordinary && (re !== 0 || im !== 0)) retain = false;
        spec.real[i] = squared;
      }
      const power = factor && ordinary
        ? factor * squared : scaledSpectrumPower(re, im, logScale);
      nps[targetRow + (col + dcX) % cols] = checkedPower(power);
    }
  }
  if (retain) {
    spec.real[0] = 0;
    workspace.periodogram = { rows, cols, wasm: isWASMFFTAvailable(), scale, source: noise.slice(), power: spec.real };
  }
  return nps;
}

/** Centered noise power spectrum, its mean, and a radial profile about the DC bin. */
export function computeNPS(noise, rows, cols, params = {}) {
  const centered = computeNPSImage(noise, rows, cols, params);
  let npsMean = 0;
  for (let i = 0; i < centered.length; i++) npsMean += (centered[i] - npsMean) / (i + 1);

  const radial = radialAverage(centered, rows, cols, {
    centerX: Math.floor(cols / 2), centerY: Math.floor(rows / 2),
  });
  return { nps: centered, mean: npsMean, radial };
}

/**
 * DQE(f) from MTF and NPS (centered, same layout).
 * @param {Float64Array} mtf modulation transfer function
 * @param {Float64Array} nps noise power spectrum
 * @param {object} params
 * @param {number} params.meanSignal large-area mean signal dbar
 * @param {number} params.quanta mean incident quanta per area qbar
 * @param {Float32ArrayConstructor|Float64ArrayConstructor} Output storage for the result
 */
export function computeDQE(mtf, nps, params = {}, Output = Float64Array) {
  const calibration = detectorDqeCalibration(params);
  if (!mtf?.length || nps?.length !== mtf.length) throw new RangeError('DQE requires matching, nonempty MTF and NPS arrays');
  const dqe = new Output(mtf.length);
  let peak = 0;
  for (let i = 0; i < mtf.length; i++) {
    const value = detectorDqeValue(mtf[i], nps[i], calibration);
    if (value > peak) peak = value;
    dqe[i] = value;
  }
  if (Output === Float32Array) {
    // Zero mean, zero transfer and missing noise estimates can all give
    // valid black maps. Catch complete underflow even in the double ratio.
    const stored = Math.fround(peak);
    if (!Number.isFinite(stored) || (stored === 0 && calibration.meanSignal !== 0 &&
        mtf.some((m, i) => m > 0 && nps[i] > 0))) {
      throw new RangeError('The result exceeds the sample range.');
    }
  }
  return dqe;
}
