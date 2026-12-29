/**
 * DetectorSample2DOp - Detector sampling stage: pixel-aperture MTF blur,
 * optional quantization, and optional read noise.
 *
 * The pixel-aperture MTF (a sinc from the active pixel width w = eta * p) is
 * applied as a frequency-domain multiply. Operates on the real (intensity)
 * channel; output is real-only.
 *
 * Shared KissFFT array bridge (historically named the 'opencv' domain).
 * Existing sampled grid is retained; this is not a downsampling operation.
 *
 * Chirplet Handbook, optics article: detector-sample-2d.md
 */

import { isWASMFFTAvailable } from '../../signals/FFT1D.js';
import { sameSamples } from '../../signals/optics2d/iterationWorkspace.js';
import { validateFFTLength } from '../../signals/fftDimension.js';
import { additionResidual } from '../../math/binaryParts.js';
import { clipMidpoint } from '../../signals/operations/softClip.js';
import { applyAperture } from '../../signals/optics2d/detectorAperture.js';
import { quantize, addDetectorNoise } from '../../signals/optics2d/detector.js';
import { requireSampleRange } from '../OperationInputError.js';

import { detectorSampleParameters, detectorSampleParameterError, usesDetectorAperture } from '../../signals/optics2d/detectorSamplingDefinition.js';

// A periodic tile of width m has exactly the same k/m frequencies as
// its repetitions on the full grid. Use a smaller transform only after
// checking every copy exactly. Ordinary images exit on the first mismatch.
// Each prime factor needs testing at most once per successful reduction.
function period(size, repeats) {
  let length = size, remaining = size;
  for (let p = 2; p * p <= remaining; p++) {
    if (remaining % p) continue;
    while (remaining % p === 0) remaining /= p;
    while (length % p === 0 && repeats(length / p, length)) length /= p;
  }
  if (remaining > 1 && repeats(length / remaining, length)) length /= remaining;
  return length;
}

function detectorTile(input, rows, cols) {
  const height = period(rows, (step, length) => {
    const stride = step * cols;
    for (let i = stride; i < length * cols; i++) if (input[i] !== input[i - stride]) return false;
    return true;
  });
  const width = period(cols, (step, length) => {
    for (let row = 0; row < height * cols; row += cols) {
      for (let i = row + step; i < row + length; i++) if (input[i] !== input[i - step]) return false;
    }
    return true;
  });
  return { width, height };
}

// Unit DC gain and automatic min/max conversion make a common offset
// irrelevant. Expose exact reflection pairs before filtering. Leave
// the data alone if any subtraction loses detail.
function centerForQuantization(values, min, max) {
  const center = clipMidpoint(min, max);
  if (!center) return;
  for (let i = 0; i < values.length; i++) {
    if (additionResidual(values[i], -center, values[i] - center) !== 0) return;
  }
  for (let i = 0; i < values.length; i++) values[i] -= center;
}

// A pattern odd about a pixel stays odd under the even aperture filter.
// Its extrema are therefore opposite and the pixel is exactly at the
// half-code. Verify the reflection before the FFT can disturb the tie.
function midpointReflections(tile, rows, cols) {
  const centers = [];
  for (let i = 0; i < tile.length; i++) {
    if (tile[i] !== 0) continue;
    const x = i % cols, y = Math.floor(i / cols);
    const sx = 2 * x % cols, sy = 2 * y % rows;
    // Opposite centers half a period apart define the same reflection.
    if (centers.length && sx === centers[0].sx && sy === centers[0].sy) continue;
    for (let r = 0; r < rows; r++) {
      const opposite = ((sy + rows - r) % rows) * cols;
      for (let c = 0; c < cols; c++) {
        if (tile[r * cols + c] !== -tile[opposite + (sx + cols - c) % cols]) return centers;
      }
    }
    centers.push({ x, y, sx, sy });
    // Two reflections generate a whole line of grating midpoints.
    // Bound the scan even for images with many unrelated zeros.
    if (centers.length === 2) break;
  }
  return centers;
}

function restoreMidpointCodes(codes, rows, cols, bits, [first, next = first]) {
  if (!first) return;
  const code = 2 ** (bits - 1);
  const dx = next.x - first.x, dy = next.y - first.y;
  let { x, y } = first;
  // Composing reflections translates by twice their separation.
  // Every center one more separation along the line is therefore
  // another odd reflection, including its half-period copies.
  do {
    const x2 = cols % 2 ? x : (x + cols / 2) % cols;
    const y2 = rows % 2 ? y : (y + rows / 2) % rows;
    codes[y * cols + x] = codes[y * cols + x2] = code;
    codes[y2 * cols + x] = codes[y2 * cols + x2] = code;
    x = (x + dx + cols) % cols;
    y = (y + dy + rows) % rows;
  } while (x !== first.x || y !== first.y);
}

function detectorLimits(samples) {
  let min = Infinity, max = -Infinity;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i];
    if (!Number.isFinite(v)) throw new RangeError('Detector sampling requires finite real samples.');
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { min, max };
}

// Only positive bit depths share a centered, filtered frame. The analog
// path has to retain the original intensity offset. Noise comes last.
function prepareDetector(input, rows, cols, params, workspace) {
  const active = usesDetectorAperture(params);
  const cache = workspace && active && params.bits > 0;
  const prior = workspace?.detector;
  const wasm = isWASMFFTAvailable();
  if (cache && prior && prior.rows === rows && prior.cols === cols &&
      prior.fillFactor === params.fillFactor && prior.wasm === wasm && sameSamples(prior.source, input)) {
    return prior.frame;
  }
  if (prior) workspace.detector = null;
  let { min, max } = detectorLimits(input);
  // Point apertures have unit response at every bin. Avoid a round trip
  // through the FFT at exact quantizer ties.
  if (!active) return { image: input, width: cols, height: rows, min, max };

  const { width, height } = detectorTile(input, rows, cols);
  const tiled = width !== cols || height !== rows;
  let image;
  if (tiled) {
    image = new Float64Array(width * height);
    for (let r = 0; r < height; r++) {
      for (let c = 0; c < width; c++) image[r * width + c] = input[r * cols + c];
    }
  } else image = new Float64Array(input);
  let centers;
  if (image.length > 1) {
    if (params.bits > 0) {
      centerForQuantization(image, min, max);
      centers = midpointReflections(image, height, width);
    }
    applyAperture(image, height, width, params.fillFactor);
    if (params.bits > 0) ({ min, max } = detectorLimits(image));
  }
  const frame = { image, width, height, min, max, centers };
  // A repeating tile already avoids a full transform. Don't keep the
  // entire input just to save a small tile.
  if (cache && !tiled) {
    workspace.detector = { rows, cols, fillFactor: params.fillFactor, wasm, source: input.slice(), frame };
  }
  return frame;
}

export class DetectorSample2DOp {
  constructor(params = {}) {
    const error = detectorSampleParameterError(params);
    if (error) throw new RangeError(error);
    this.params = detectorSampleParameters(params);
  }

  executeRealOpenCV(realIn, rows, cols, { forUpload = false, workspace } = {}) {
    const N = rows * cols;
    validateFFTLength(rows);
    validateFFTLength(cols);
    if (N > 2 ** 24 || realIn?.length !== N) {
      throw new RangeError('Detector sampling requires one finite real sample per pixel and at most 16,777,216 pixels.');
    }
    const frame = prepareDetector(realIn, rows, cols, this.params, workspace);
    const { width, height, min, max, centers } = frame;
    const tiled = width !== cols || height !== rows;
    const { bits, readNoise, seed } = this.params;
    // The aperture can't increase the L2 norm. The 32-bit polar
    // Gaussian sampler has radius at least 2^-31 before conversion,
    // so the magnitude of either deviate is less than 10. Only
    // extreme settings need a double result and a range check.
    const peak = Math.max(-min, max);
    const bound = bits ? 2 ** bits : Math.sqrt(N) * peak;
    const checkRange = forUpload && (!Number.isFinite(Math.fround(bound + 10 * readNoise)) ||
      (!bits && peak > 0 && peak < 2 ** -126) || (readNoise > 0 && readNoise < 2 ** -126));
    const Output = forUpload && !checkRange ? Float32Array : Float64Array;
    let img = frame.image;
    if (bits > 0) {
      // Unsigned codes fit exactly in Float32. Keep the filtered frame
      // separate from the result that will be transferred to the editor.
      const preserve = img === realIn || workspace?.detector?.frame === frame;
      img = quantize(img, { bits, min, max }, preserve ? new Output(img.length) : img);
      if (centers) restoreMidpointCodes(img, height, width, bits, centers);
    }
    if (tiled) {
      // Defer rounding an analog signal until after adding read noise.
      const full = readNoise && !bits ? new Float64Array(N) : new Output(N);
      for (let r = 0; r < height; r++) {
        const start = r * cols;
        full.set(img.subarray(r * width, (r + 1) * width), start);
        for (let n = width; n < cols; n *= 2) {
          full.copyWithin(start + n, start, start + Math.min(n, cols - n));
        }
      }
      for (let n = height * cols; n < N; n *= 2) full.copyWithin(n, 0, Math.min(n, N - n));
      img = full;
    }
    // Read noise belongs to individual pixels, never to the repeating tile.
    const reusable = img !== realIn && img instanceof Output;
    if (readNoise > 0) img = addDetectorNoise(img, { readNoise, seed, shotNoise: false }, reusable ? img : new Output(N));
    if (checkRange) {
      requireSampleRange(img, 'The result exceeds the sample range.');
      return new Float32Array(img);
    }
    return reusable || readNoise > 0 ? img : new Output(img);
  }

  executeOpenCV(realIn, imagIn, rows, cols, settings) {
    const real = this.executeRealOpenCV(realIn, rows, cols, settings);
    return { real, imag: settings?.forUpload ? null : new Float64Array(real.length) };
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    const next = { ...this.params, ...params };
    const error = detectorSampleParameterError(next);
    if (error) throw new RangeError(error);
    this.params = detectorSampleParameters(next);
  }

  static getParameterError(params) { return detectorSampleParameterError(params); }

  static getOutputIsRealOnly() {
    return true;
  }

  static getDomain() {
    return 'opencv';
  }

  static getMetadata() {
    return {
      id: 'detector-sample',
      name: 'Detector Sampling / Pixel MTF',
      symbol: '\\mathrm{MTF}_{\\text{pix}}',
      description: 'Pixel-aperture MTF blur, optional quantization and read noise',
      category: 'Optics',
      docKey: 'detector-sample-2d',
      mathDefinition: 'g=Q_B(\\mathcal F^{-1}[H_{\\mathrm{pix}}\\mathcal F(\\operatorname{Re}f)])+\\sigma Z,\\quad H_{\\mathrm{pix}}=\\operatorname{sinc}(\\eta k/N_x)\\operatorname{sinc}(\\eta l/N_y)',
      complexNote: 'Uses the real input channel; output is real-only; existing grid retained',
      parameters: [
        { name: 'applyMTF', displayName: 'Apply Pixel Aperture', type: 'boolean', default: true,
          description: 'Filter the existing periodic grid by the pixel aperture response' },
        {
          name: 'pixelPitch',
          displayName: 'Pixel Pitch (m)',
          type: 'number',
          default: 1e-5,
          min: Number.MIN_VALUE,
          step: 1e-6,
          description: 'Sets Nyquist without resampling',
        },
        {
          name: 'fillFactor',
          displayName: 'Active Width / Pitch',
          type: 'number',
          default: 0.9,
          min: 0, max: 1,
          step: 0.05,
          // Keep invalid stored values reachable even with the stage off.
          visibleWhen: ({ applyMTF, fillFactor }) => applyMTF !== false || !!detectorSampleParameterError({ fillFactor }),
          description: 'Active aperture fraction of the pitch (sets the MTF width)',
        },
        {
          name: 'bits',
          displayName: 'Bit Depth',
          type: 'integer',
          default: 0,
          min: 0, max: 24,
          step: 1,
          description: 'Quantization bit depth (0 = off)',
        },
        {
          name: 'readNoise',
          displayName: 'Read Noise',
          type: 'number',
          default: 0,
          min: 0,
          step: 1,
          description: 'Additive read-noise standard deviation (0 = off)',
        },
        { name: 'seed', displayName: 'Noise Seed', type: 'integer', default: 1,
          min: 0, max: 0xffffffff, step: 1,
          visibleWhen: ({ readNoise, seed }) => readNoise > 0 || !!detectorSampleParameterError({ seed }),
          description: 'Unsigned integer seed for repeatable Gaussian read noise' },
      ],
    };
  }
}
