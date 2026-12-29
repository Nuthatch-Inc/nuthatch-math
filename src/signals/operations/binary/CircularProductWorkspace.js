import { circularTransformLength, MAX_LINEAR_PRODUCT_INPUT, validateFFTLength } from '../../fftDimension.js';
import { computeFFT1D, isWASMFFTAvailable, publishedFFTFrame, createFFT1DStaging, interleavedFFT1DBuffers, NORMALIZE_N, NORMALIZE_NONE } from '../../FFT1D.js';
import { normalizationDivisors } from '../normalizationDivisors.js';
import { complexSquaredMagnitude } from '../../complexRepresentations.js';
import { normalizeCorrelationInput } from '../normalizeCorrelationInput.js';
import { correlationPairCount } from '../correlationParameters.js';
import { binaryExponent, scaleByPowerOfTwo } from '../../../math/binaryParts.js';
import { gcd } from '../../../math/gcd.js';
import { tryShortProduct } from './shortProduct.js';
import { tryBoxcarProduct } from './boxcarProduct.js';
import { resolveCircularPeaks } from './selfCorrelationPeaks.js';

export function productLength(n, boundary) {
  validateFFTLength(n);
  if (boundary === 'zero') {
    if (n > MAX_LINEAR_PRODUCT_INPUT) throw new RangeError('Zero outside needs room for twice the record. Use at most 524,288 samples.');
    return 2 ** Math.ceil(Math.log2(2 * n - 1));
  }
  return circularTransformLength(n);
}

// Each forward spectrum can grow by N. Leave room for their product and
// for the unnormalized inverse on either FFT backend. Only values near the
// ends of binary64 need to move into another exponent range.
function productRange(real, imag, input) {
  const n = input.real.length;
  let r = 0, i = 0, count = 0;
  for (let k = 0; k < n; k++) {
    r = Math.max(r, Math.abs(real[k]));
    i = Math.max(i, Math.abs(imag[k]));
    if (input.real[k] !== 0 || input.imag[k] !== 0) count++;
  }
  const peak = Math.max(r, i), small = Math.min(r, i);
  if (!Number.isFinite(peak)) return { exponent: 0, gap: 0, finite: false };
  const gap = small === 0 ? Infinity : small < peak / 4096 ? binaryExponent(peak) - binaryExponent(small) : 0;
  const exponent = peak > 2 ** 440 || (peak > 0 && peak < 2 ** -440) ? binaryExponent(peak) : 0;
  let first = 0, last = n - 1;
  while (first < n && input.real[first] === 0 && input.imag[first] === 0) first++;
  while (last > first && input.real[last] === 0 && input.imag[last] === 0) last--;
  return { exponent, gap, finite: true, imaginary: i > r, first, last, count };
}

// Inspect the samples, since file and operator inputs may have no channel
// flags. For a pure partner the small × small term is exactly zero. Both
// output components can then be recovered from a single balanced product.
function onOneAxis({ real, imag }) {
  let hasReal = false, hasImag = false;
  for (let i = 0; i < real.length; i++) {
    if (real[i] !== 0) hasReal = true;
    if (imag[i] !== 0) hasImag = true;
    if ((hasReal && hasImag) || !Number.isFinite(real[i]) || !Number.isFinite(imag[i])) return false;
  }
  return true;
}

function scaleInput(source, out, exponent, n) {
  if (!exponent) {
    if (out !== source) out.set(source);
  } else if (exponent >= -1022 && exponent <= 1023) {
    const gain = 2 ** exponent;
    for (let k = 0; k < n; k++) out[k] = source[k] * gain;
  } else {
    for (let k = 0; k < n; k++) out[k] = scaleByPowerOfTwo(source[k], exponent);
  }
}

function forwardProduct(input, normalization, centered, staging, destination, boost = 0, partner) {
  let { real, imag } = input;
  const n = real.length;
  const padded = staging.realIn.length !== n;
  let factors;
  if (normalization) {
    factors = normalizeCorrelationInput(real, imag, staging.realIn, staging.imagIn, normalization);
    real = staging.realIn;
    imag = staging.imagIn;
  }
  const range = productRange(real, imag, input);
  if (partner && !boost && range.gap && Number.isFinite(range.gap) && onOneAxis(partner)) boost = range.gap;
  if (range.exponent || boost) {
    const re = (range.imaginary ? boost : 0) - range.exponent;
    const im = (range.imaginary ? 0 : boost) - range.exponent;
    scaleInput(real, staging.realIn, re, n);
    scaleInput(imag, staging.imagIn, im, n);
    real = staging.realIn;
    imag = staging.imagIn;
  } else if (padded && !normalization) {
    staging.realIn.set(real);
    staging.imagIn.set(imag);
    real = staging.realIn;
    imag = staging.imagIn;
  }
  if (padded) {
    real.fill(0, n);
    imag.fill(0, n);
  }
  computeFFT1D(real, imag, centered && !padded, false, NORMALIZE_NONE, staging, destination);
  return { ...range, factors, input, boost };
}

function transformOperand(input, normalization, centered, staging, spectrum, boost, partner, frame) {
  const cached = frame && spectrum.source?.get(frame);
  if (cached && cached.centered === centered && cached.normalization === normalization) return cached.range;

  // Invalidate before writing, including a failed normalization or a
  // second transform for a weak channel. Its gain can depend on the partner.
  spectrum.source = undefined;
  const range = forwardProduct(input, normalization, centered, staging, spectrum, boost, partner);
  if (frame && range.finite && (range.gap === 0 || range.gap === Infinity)) {
    spectrum.source = new WeakMap([[frame, { centered, normalization, range }]]);
  }
  return range;
}

function rescale(values, factor, exponent, options) {
  // Apply the lag divisor before restoring large amplitudes. The raw sum
  // can overflow while the average is finite. Wrap uses the same N at
  // every lag, including the tails of a padded non-power-of-two transform.
  if (options.pairAverage) {
    const n = values.length, origin = options.zeroCentered ? Math.floor(n / 2) : 0;
    if (options.boundary === 'zero') {
      for (let k = 0; k < n; k++) {
        const mean = values[k] / correlationPairCount(n, k - origin, options.boundary);
        values[k] = exponent ? scaleByPowerOfTwo(mean, exponent) : mean;
      }
      return;
    }
    factor /= correlationPairCount(n, 0, options.boundary);
  }
  if (exponent && factor === 1) {
    scaleInput(values, values, exponent, values.length);
  } else if (exponent) {
    for (let k = 0; k < values.length; k++) values[k] = scaleByPowerOfTwo(values[k] * factor, exponent);
  } else if (factor !== 1) {
    for (let k = 0; k < values.length; k++) values[k] *= factor;
  }
}

// When the two dominant components have the same axis, the imaginary
// output consists only of cross terms. For opposite axes the real output
// has that property. Each such term uses *one* smaller input component.
// Boost both smaller components by the same exact power of two, retain
// only that output, then undo the gain. The other output uses the original
// product, since its small × small term would get the gain twice.
function finishProduct(left, right, output, options, staging, replay, divisor) {
  let { outputScale: factor } = options;
  let exponent = left.exponent + right.exponent;
  if (divisor) {
    // Divide by a norm without forming its square or its reciprocal.
    const { scale, norm } = divisor;
    const e = binaryExponent(scale);
    exponent -= e;
    factor /= (scale / 2 ** e) * norm;
  }
  const same = left.imaginary === right.imaginary;
  const main = same ? output.real : output.imag;
  const cross = same ? output.imag : output.real;
  const boost = Math.min(left.gap, right.gap);
  if (boost === Infinity) {
    // A structurally absent channel must stay zero through e.g. Sign.
    cross.fill(0);
  } else {
    if (boost && !left.boost && !right.boost) replay(boost, same);
    rescale(cross, factor, exponent - boost, options);
  }
  rescale(main, factor, exponent, options);
  restoreProductSupport(left, right, output, options, staging);
}

function inverseProduct(spectrum, staging, output, options) {
  const { zeroCentered: centered, conjugateReference: correlation, boundary } = options;
  const n = output.real.length;
  const m = spectrum.real.length;
  if (m === n) {
    computeFFT1D(spectrum.real, spectrum.imag, centered, true, NORMALIZE_N, staging, output);
    return;
  }
  const linear = computeFFT1D(spectrum.real, spectrum.imag, false, true, NORMALIZE_N, staging, spectrum);
  // The forward inputs were in storage order. Correlation cancels their
  // common origin, whereas convolution adds it twice. Each residue has at
  // most two terms: j and j-n for correlation, j and j+n for convolution.
  const origin = centered ? Math.floor(n / 2) : 0;
  if (boundary === 'zero') {
    // Read only the original coordinate interval. Negative lags are at
    // the end of the padded correlation, before any folding by period N.
    for (let k = 0; k < n; k++) {
      const j = correlation ? (k < origin ? m + k - origin : k - origin) : k + origin;
      output.real[k] = linear.real[j];
      output.imag[k] = linear.imag[j];
    }
    return;
  }
  const offset = correlation ? n - origin : origin;
  for (let k = 0; k < n; k++) {
    const j = (k + offset) % n;
    const other = correlation ? m - n + j : n + j;
    const hasOther = correlation ? j > 0 : j < n - 1;
    output.real[k] = linear.real[j] + (hasOther ? linear.real[other] : 0);
    output.imag[k] = linear.imag[j] + (hasOther ? linear.imag[other] : 0);
  }
}

// Bits 1 and 2 mark possible real and imaginary contributions. Only the
// FFT computes amplitudes. A pair of nonzero terms may still cancel.
function channelsAt(input, k, realMask = 1, imagMask = 2) {
  return (input.real[k] !== 0 ? realMask : 0) | (input.imag[k] !== 0 ? imagMask : 0);
}

function restoreSparseSupport(left, right, output, options, staging) {
  const n = output.real.length;
  const origin = options.zeroCentered ? Math.floor(n / 2) : 0;
  const wrapped = options.boundary !== 'zero';
  // The inverse has consumed these buffers. Each list and the mask
  // use at most N entries, regardless of the number of tap pairs.
  // Each channel mask needs only two bits. The consumed imaginary
  // plane has room for both byte lists even without JS FFT scratch.
  const { realIn: taps, imagIn } = staging;
  const channels = new Uint8Array(imagIn.buffer, imagIn.byteOffset, n);
  const allowed = new Uint8Array(imagIn.buffer, imagIn.byteOffset + n, n);
  allowed.fill(0);
  // Division by a real sum preserves each tap's axes. An imaginary
  // divisor exchanges them. For a general rotation, allow both unless
  // the normalized reference lies entirely on one axis.
  let realMask = 1, imagMask = 2;
  if (options.referenceNormalization === 'sum') {
    const { sumReal, sumImag } = right.factors;
    if (sumReal === 0) {
      realMask = 2;
      imagMask = 1;
    } else if (sumImag !== 0) {
      realMask = imagMask = right.gap === Infinity ? (right.imaginary ? 2 : 1) : 3;
    }
  }
  let size = 0;
  for (let j = right.first; j <= right.last; j++) {
    const bits = channelsAt(right.input, j, realMask, imagMask);
    if (!bits) continue;
    taps[size] = options.conjugateReference ? origin - j : j - origin;
    channels[size++] = bits;
  }
  for (let i = left.first; i <= left.last; i++) {
    const a = channelsAt(left.input, i);
    if (!a) continue;
    for (let j = 0; j < size; j++) {
      // A stored index and a signed tap offset need at most one wrap.
      let k = i + taps[j];
      if (k < 0 || k >= n) {
        if (!wrapped) continue;
        k += k < 0 ? n : -n;
      }
      const b = channels[j];
      allowed[k] |= a === 3 || b === 3 ? 3 : a === b ? 1 : 2;
    }
  }
  for (let k = 0; k < n; k++) {
    if (!(allowed[k] & 1)) output.real[k] = 0;
    if (!(allowed[k] & 2)) output.imag[k] = 0;
  }
}

function tapStride({ first, last, count, input }) {
  let stride = last - first;
  // Too many samples for any gap of two or more.
  if (2 * (count - 1) > stride) return 1;
  for (let i = first + 1; i < last && stride > 1; i++) {
    if (channelsAt(input, i)) stride = gcd(i - first, stride);
  }
  return stride;
}

// FFT roundoff is not evidence of a contribution. Exclude lags whose
// supports cannot meet, before a downstream Sign or Phase can amplify them.
// Use indices only: an arbitrarily small nonzero sample counts as present.
function restoreProductSupport(left, right, output, options, staging) {
  if (!left.finite || !right.finite) return;
  const { zeroCentered, conjugateReference: correlation, boundary } = options;
  const n = output.real.length;
  const origin = zeroCentered ? Math.floor(n / 2) : 0;
  if (left.first === n || right.first === n) {
    output.real.fill(0);
    output.imag.fill(0);
    return;
  }
  // On a circle, sets with more than N taps between them must meet
  // at every shift. The other component is already zero for pure axes.
  if (boundary !== 'zero' && left.count + right.count > n
      && left.gap === Infinity && right.gap === Infinity) return;
  // A short filter can leave holes inside a wrapped record or in just
  // one channel. Cover up to four taps against a full record while
  // keeping this pass linear for longer filters and autocorrelations.
  if (left.count * right.count <= 4 * n) {
    restoreSparseSupport(left, right, output, options, staging);
    return;
  }

  const width = left.last - left.first + right.last - right.first + 1;
  const start = correlation ? left.first - right.last + origin : left.first + right.first - origin;
  const a = tapStride(left);
  const stride = a > 1 ? gcd(a, left === right ? a : tapStride(right)) : 1;
  if (stride > 1) {
    // All possible sums or differences lie on this lattice. Its finite
    // span is shorter than two periods. Check both possible offsets
    // when folding, even when the spacing does not divide the period.
    const wrapped = boundary !== 'zero';
    let d = wrapped ? (n - start % n) % n : -start;
    for (let k = 0; k < n; k++) {
      if (d < 0 || d >= width ||
          (d % stride && (!wrapped || d + n >= width || (d + n) % stride))) {
        output.real[k] = output.imag[k] = 0;
      }
      if (++d === n && wrapped) d = 0;
    }
    return;
  }
  if (boundary === 'zero') {
    for (const values of [output.real, output.imag]) {
      if (start > 0) values.fill(0, 0, start);
      if (start + width < n) values.fill(0, Math.max(0, start + width));
    }
    return;
  }
  if (width >= n) return;
  const from = (start + n) % n;
  const end = from + width;
  for (const values of [output.real, output.imag]) {
    if (end <= n) {
      values.fill(0, 0, from);
      values.fill(0, end);
    } else values.fill(0, end - n, from);
  }
}

// Matching samples can come from two saved copies of the same graph.
// A tolerance would turn close-but-distinct signals into an exact match.
function identicalSamples(a, b) {
  if (a.real === b.real && a.imag === b.imag) return true;
  for (let i = 0; i < a.real.length; i++) {
    if (a.real[i] !== b.real[i] || a.imag[i] !== b.imag[i]) return false;
  }
  return true;
}

// Self-correlation needs only one forward transform. This also keeps
// coefficient and projection normalizations consistent at a decision
// threshold, whether the graph used one input or two identical copies.
export function executeSelfProduct(input, output, staging, spectrum, options) {
  const { zeroCentered, signalNormalization, referenceNormalization, projection } = options;
  const dimension = input.real.length;
  const coefficient = projection || signalNormalization === 'energy';
  const referenceNorm = !coefficient && referenceNormalization === 'energy'
    ? normalizationDivisors(input.real, input.imag, 'energy') : null;
  const evaluate = (target, boost) => {
    const range = forwardProduct(input, coefficient ? 'energy' : null, zeroCentered, staging, spectrum, boost);
    for (let k = 0; k < spectrum.real.length; k++) {
      spectrum.real[k] = complexSquaredMagnitude(spectrum.real[k], spectrum.imag[k]);
      spectrum.imag[k] = 0;
    }
    inverseProduct(spectrum, staging, target, options);
    return range;
  };
  const range = evaluate(output, 0);
  finishProduct(range, range, output, options, staging, boost => {
    if (staging.crossScratch?.length !== dimension) staging.crossScratch = new Float64Array(dimension);
    evaluate({ real: staging.crossScratch, imag: output.imag }, boost);
  }, referenceNorm);
  if (!range.finite) return;
  const origin = zeroCentered ? Math.floor(dimension / 2) : 0;
  // Remove residual gain using the measured zero-lag energy.
  const peak = output.real[origin];
  if (coefficient && peak > 0 && peak !== 1) {
    for (let k = 0; k < dimension; k++) {
      output.real[k] /= peak;
      output.imag[k] /= peak;
    }
  }
  // Autocorrelation is Hermitian. These lags are their own negatives.
  output.imag[origin] = 0;
  if (options.boundary !== 'zero' && dimension % 2 === 0) output.imag[zeroCentered ? 0 : dimension / 2] = 0;
  if (coefficient && peak > 0 && Number.isFinite(peak) && options.boundary !== 'zero') {
    resolveCircularPeaks(input, output, origin, staging.realIn);
  }
}

// FFT1D consumes its staged input before writing its result.
export class CircularProductWorkspace {
  constructor(dimension, boundary = 'wrap') {
    this.dimension = dimension;
    this.boundary = boundary;
    this.length = productLength(dimension, boundary);
  }

  getStaging() {
    return this.staging ??= createFFT1DStaging(this.length);
  }

  prepareTransforms() {
    const { length } = this;
    this.getStaging();
    this.signalSpectrum = { real: this.staging.realIn, imag: this.staging.imagIn };
    // Keep the signal spectrum intact through the reference FFT. The JS FFT
    // packs its input before writing the interleaved output, then unpacks that
    // output after the interleaved input is free. KissFFT uses only split planes.
    const { input, output } = interleavedFFT1DBuffers(this.staging);
    this.referenceStaging = {
      input, output,
      realIn: output.subarray(0, length), imagIn: output.subarray(length),
    };
    // KissFFT has its own interleaved heap. On that backend the same
    // two buffers can hold both input spectra between edits. Multiplication
    // and the inverse use only the split staging planes.
    this.leftSpectrum = { real: this.referenceStaging.realIn, imag: this.referenceStaging.imagIn };
    this.referenceSpectrum = { real: input.subarray(0, length), imag: input.subarray(length) };
  }

  executeInto(signal, reference, output, options) {
    const { zeroCentered, signalNormalization, referenceNormalization, conjugateReference, projection } = options;
    // Keep the exact zero-lag match for a normalized self-correlation.
    // A complex sum can rotate a reference, breaking Hermitian symmetry.
    const self = conjugateReference && referenceNormalization !== 'sum' && identicalSamples(signal, reference);
    if (!self && tryShortProduct(signal, reference, output, options, this)) return;
    if (!self && tryBoxcarProduct(signal, reference, output, options, this)) return;
    if (!this.signalSpectrum) this.prepareTransforms();
    const product = this.signalSpectrum;
    const leftFrame = publishedFFTFrame(signal), rightFrame = publishedFFTFrame(reference);
    const reuse = !self && (leftFrame || rightFrame) && isWASMFFTAvailable();
    const a = reuse ? this.leftSpectrum : product, b = this.referenceSpectrum;
    if (!reuse) {
      // The JS FFT may overwrite either interleaved buffer.
      this.leftSpectrum.source = b.source = undefined;
    }
    if (self) return executeSelfProduct(signal, output, this.staging, product, options);
    const evaluate = (target, boost) => {
      const left = transformOperand(signal, signalNormalization, zeroCentered, this.staging, a,
        boost, reference, reuse && !boost && leftFrame);
      if (projection && !left.finite) throw new RangeError('Normalization requires finite input samples.');
      const right = transformOperand(reference, referenceNormalization, zeroCentered,
        reuse ? this.staging : this.referenceStaging, b, boost, signal, reuse && !boost && rightFrame);
      for (let k = 0; k < a.real.length; k++) {
        const ar = a.real[k], ai = a.imag[k];
        const br = b.real[k], bi = conjugateReference ? -b.imag[k] : b.imag[k];
        product.real[k] = ar * br - ai * bi;
        product.imag[k] = ar * bi + ai * br;
      }
      inverseProduct(product, this.staging, target, options);
      return { left, right };
    };
    const { left, right } = evaluate(output, 0);
    finishProduct(left, right, output, options, this.staging, (boost, same) => {
      const scratch = this.crossScratch ??= new Float64Array(this.dimension);
      evaluate(same ? { real: scratch, imag: output.imag } : { real: output.real, imag: scratch }, boost);
    }, projection ? right.factors : null);
  }
}
