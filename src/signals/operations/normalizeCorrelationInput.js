import { normalizationDivisors, normalizeComplexInto } from './normalizationDivisors.js';
import { additionResidual, binaryExponent, needsProductScaling, productSumQuotient } from '../../math/binaryParts.js';
import { pairAverageOption } from './correlationParameters.js';

// The impulse response and the direct product must divide by the same
// energy. Squaring a rounded norm loses even an exact half for [1, 1].
export function correlationDivisor({ real, imag }, { squared = false, scaled = false } = {}) {
  const { scale, norm, normSquared } = normalizationDivisors(real, imag, 'energy');
  const power = scaled || needsProductScaling(scale) ? binaryExponent(scale) : 0;
  const factor = scale / 2 ** power;
  return squared ? { divisor: factor * factor * normSquared, exponent: 2 * power }
    : { divisor: factor * norm, exponent: power };
}

export function projectReferenceInto(reference, real, imag) {
  const { divisor, exponent } = correlationDivisor(reference, { squared: true });
  for (let i = 0; i < real.length; i++) {
    if (exponent) {
      real[i] = productSumQuotient(reference.real[i], 1, 0, 0, divisor, exponent);
      imag[i] = productSumQuotient(reference.imag[i], 1, 0, 0, divisor, exponent);
    } else {
      real[i] = reference.real[i] / divisor;
      imag[i] = reference.imag[i] / divisor;
    }
  }
}

// Normalize before the FFT so tiny/large input amplitudes cannot underflow or
// overflow an energy product. Caller-owned scratch keeps live updates reusable.
export function normalizeCorrelationInput(real, imag, outReal, outImag, mode) {
  if (mode === 'energy') return normalizeComplexInto(real, imag, outReal, outImag, mode);
  if (mode !== 'sum') throw new Error(`Unsupported reference normalization: ${mode}`);
  let scale = 0;
  for (let i = 0; i < real.length; i++) scale = Math.max(scale, Math.abs(real[i]), Math.abs(imag[i]));
  if (scale === 0) { outReal.fill(0); outImag.fill(0); return; }
  let re = 0, im = 0, absSum = 0, correctionRe = 0, correctionIm = 0;
  for (let i = 0; i < real.length; i++) {
    const r = real[i] / scale, m = imag[i] / scale;
    const nextRe = re + r, nextIm = im + m;
    correctionRe += additionResidual(re, r, nextRe);
    correctionIm += additionResidual(im, m, nextIm);
    re = nextRe; im = nextIm;
    absSum += Math.abs(r) + Math.abs(m);
  }
  re += correctionRe; im += correctionIm;
  if (Math.hypot(re, im) <= 32 * Number.EPSILON * absSum) {
    throw new RangeError('Cannot normalize a nonzero reference with zero sum. Choose None or Unit energy.');
  }
  const sumScale = Math.max(Math.abs(re), Math.abs(im));
  const r = re / sumScale, m = im / sumScale, denominator = r * r + m * m;
  for (let i = 0; i < real.length; i++) {
    const a = (real[i] / scale) / sumScale, b = (imag[i] / scale) / sumScale;
    outReal[i] = (a * r + b * m) / denominator;
    outImag[i] = (b * r - a * m) / denominator;
  }
  // Keep the divisor direction for the product's support check. Even
  // a very small nonzero component can rotate a real tap off its axis.
  return { sumReal: r, sumImag: m };
}

export function validateAutoCorrelationNormalization(mode, dimension) {
  // Only the 1D caller opts into finite-record pair averaging.
  if (dimension === 1 && mode === pairAverageOption.value) return mode;
  if (!['none', 'biased', 'coefficient'].includes(mode)) {
    const choices = dimension === 1 ? 'None, Average, Average over pairs, or Coefficient' : 'None, Divide by N, or Coefficient';
    throw new RangeError(`Unsupported circular autocorrelation normalization: ${mode}. Choose ${choices}.`);
  }
  return mode;
}
