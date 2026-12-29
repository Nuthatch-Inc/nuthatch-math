import { boundedProductSum, needsProductScaling } from '../../../math/binaryParts.js';
import { SampleSum } from '../../sampleStatistics.js';
import { correlationPairCount } from '../correlationParameters.js';
import { correlationDivisor, normalizeCorrelationInput } from '../normalizeCorrelationInput.js';
import { resolveUnitPeak } from './selfCorrelationPeaks.js';

// A single run of equal weights can straddle the seam only with Wrap.
function boxcar({ real, imag }, wrap) {
  let first = -1, width = 0, weight = 0, imaginary = 0;
  for (let i = 0; i < real.length; i++) {
    const value = real[i], other = imag[i];
    if (value === 0 && other === 0) continue;
    if (width && (value !== weight || other !== imaginary)) return null;
    const prev = i ? i - 1 : wrap ? real.length - 1 : -1;
    if (prev < 0 || (real[prev] === 0 && imag[prev] === 0)) {
      if (first !== -1) return null;
      first = i;
    }
    weight = value;
    imaginary = other;
    width++;
  }
  return width && Number.isFinite(weight) && Number.isFinite(imaginary)
    ? { first: Math.max(0, first), width, weight, imaginary } : null;
}

// Round once per output. Removing the outgoing sample from a rounded
// sum could lose a weak pulse or leave a false signal for Normalize.
export function tryBoxcarProduct(signal, reference, output, options, workspace) {
  // Prefer a constant reference. Dividing by its sum cancels its gain and phase.
  const wrap = options.boundary !== 'zero';
  const right = boxcar(reference, wrap);
  const left = (!right || options.signalNormalization) ? boxcar(signal, wrap) : null;
  if (!right && !left) return false;
  const { first, width, weight, imaginary } = right || left;
  const n = signal.real.length, origin = options.zeroCentered ? Math.floor(n / 2) : 0;
  let { real, imag } = right ? signal : reference;
  const mean = right && options.referenceNormalization === 'sum';
  if (!right && options.referenceNormalization === 'sum') {
    const work = workspace.getStaging();
    normalizeCorrelationInput(real, imag, work.realIn, work.imagIn, 'sum');
    real = work.realIn;
    imag = work.imagIn;
  }

  // Leave extreme scaled products to the range-protected transform.
  // A mean divides the exact sum directly and needs no weight product.
  if (!mean && (needsProductScaling(weight) || needsProductScaling(imaginary))) return false;
  let hasImag = false;
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(real[i]) || !Number.isFinite(imag[i])) return false;
    if (!mean && (needsProductScaling(real[i]) || needsProductScaling(imag[i]))) return false;
    if (imag[i] !== 0) hasImag = true;
  }
  let divisor = 1 / options.outputScale;
  if (options.signalNormalization) divisor *= correlationDivisor(signal).divisor;
  if (options.referenceNormalization === 'energy') {
    divisor *= correlationDivisor(reference, { squared: options.projection }).divisor;
  }

  // Convolution sums f[i + origin - k]. Correlation sums f[k + lag]
  // or, for a box on the left, conj(g[k - lag]) in reverse output order.
  const reverse = options.conjugateReference && !right;
  let start = !options.conjugateReference ? origin - first - width + 1
    : reverse ? first + origin - (n - 1) : first - origin;
  if (wrap) start = (start % n + n) % n;
  const realSum = new SampleSum(mean ? width : 1);
  const imagSum = hasImag ? new SampleSum(mean ? width : 1) : null;
  function update(i, sign) {
    if (wrap) i %= n;
    else if (i < 0 || i >= n) return;
    realSum.add(sign * real[i]);
    if (imagSum) imagSum.add(sign * imag[i]);
  }
  const a = mean ? 1 : weight;
  const b = mean ? 0 : (right && options.conjugateReference ? -imaginary : imaginary);
  for (let j = 0; j < width; j++) update(start + j, 1);
  for (let i = 0; i < n; i++) {
    if (i && (!wrap || width < n)) {
      update(start + i - 1, -1);
      update(start + i - 1 + width, 1);
    }
    const k = reverse ? n - i - 1 : i;
    const d = options.pairAverage ? correlationPairCount(n, k - origin, options.boundary) : divisor;
    const x = realSum.value(), y = imagSum ? imagSum.value() : 0;
    const v = reverse ? -y : y;
    if (b === 0) {
      output.real[k] = x * a / d;
      output.imag[k] = v * a / d;
    } else {
      output.real[k] = boundedProductSum(x, a, -v, b) / d;
      output.imag[k] = boundedProductSum(x, b, v, a) / d;
    }
  }
  if (options.signalNormalization) {
    // A box matches exactly only at lags that align two constant runs
    // of equal width. Decide this before a threshold tests the rounded peak.
    const equalWidth = left?.width === right?.width;
    const lag = equalWidth ? left.first - right.first : 0;
    for (let k = 0; k < n; k++) {
      if (Math.max(Math.abs(output.real[k]), Math.abs(output.imag[k])) <= 0.5) continue;
      const offset = k - origin - lag;
      const matched = equalWidth && (wrap ? width === n || offset % n === 0 : offset === 0);
      resolveUnitPeak(output.real, output.imag, k, matched);
    }
  }
  return true;
}
