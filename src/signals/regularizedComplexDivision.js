import { binaryExponent, boundedProductSum, needsProductScaling, productSumQuotient } from '../math/binaryParts.js';

// Only called for a partially measured numerator and a finite axis divisor.
function divideMeasured(value, divisor, epsilon, rootEpsilon) {
  if (!Number.isFinite(value)) return NaN;
  if (value === 0) return 0;
  if (Math.abs(divisor) >= rootEpsilon) return value / divisor;
  const exponent = binaryExponent(epsilon);
  return productSumQuotient(value, divisor, 0, 0, epsilon / 2 ** exponent, exponent);
}

/** A*conj(B)/max(|B|², epsilon), for both ordinary and extreme component scales. */
export function regularizedComplexDivisionInto(realA, imagA, realB, imagB, epsilon, realOut, imagOut) {
  const rootEpsilon = Math.sqrt(epsilon);
  for (let n = 0; n < realA.length; n++) {
    const a = realA[n], b = imagA[n], c = realB[n], d = imagB[n];
    const numeratorScale = Math.max(Math.abs(a), Math.abs(b));
    const denominatorScale = Math.max(Math.abs(c), Math.abs(d));
    if (numeratorScale === 0 || denominatorScale === 0) {
      realOut[n] = imagOut[n] = 0;
      continue;
    }
    if (!Number.isFinite(numeratorScale) || !Number.isFinite(denominatorScale)) {
      if (Number.isFinite(denominatorScale) && (c === 0 || d === 0)) {
        const divisor = d === 0 ? c : d;
        realOut[n] = divideMeasured(d === 0 ? a : b, divisor, epsilon, rootEpsilon);
        imagOut[n] = divideMeasured(d === 0 ? b : -a, divisor, epsilon, rootEpsilon);
        continue;
      }
      // Keep a structural zero when both products in that channel vanish.
      // In particular, the quotient of two real measurements stays real.
      realOut[n] = (a === 0 || c === 0) && (b === 0 || d === 0) ? 0 : NaN;
      imagOut[n] = (b === 0 || c === 0) && (a === 0 || d === 0) ? 0 : NaN;
      continue;
    }
    // A real or imaginary divisor scales or rotates the original coordinates.
    // Keep the Cartesian formula's signed zero on an exactly empty coordinate.
    if ((c === 0 || d === 0) && denominatorScale >= rootEpsilon) {
      if (d === 0) {
        realOut[n] = a === 0 ? a * c + b * d : a / c;
        imagOut[n] = b === 0 ? b * c - a * d : b / c;
      } else {
        realOut[n] = b === 0 ? a * c + b * d : b / d;
        imagOut[n] = a === 0 ? b * c - a * d : -a / d;
      }
      continue;
    }
    // Scaling by arbitrary maxima rounds away small differences.
    // Keep the original factors where even the low products fit.
    if (!needsProductScaling(a) && !needsProductScaling(b) && !needsProductScaling(c) && !needsProductScaling(d)) {
      const divisor = Math.max(c * c + d * d, epsilon);
      realOut[n] = boundedProductSum(a, c, b, d) / divisor;
      imagOut[n] = boundedProductSum(b, c, -a, d) / divisor;
      continue;
    }
    const br = c / denominatorScale, bi = d / denominatorScale;
    const normSquared = br * br + bi * bi;
    const regularized = denominatorScale < rootEpsilon &&
      denominatorScale < rootEpsilon / Math.sqrt(normSquared);
    const scale = regularized ? epsilon : denominatorScale;
    const exponent = binaryExponent(scale);
    const significand = scale / 2 ** exponent;
    const divisor = regularized ? significand : significand * significand * normSquared;
    const divisorExponent = regularized ? exponent : 2 * exponent;
    realOut[n] = productSumQuotient(a, c, b, d, divisor, divisorExponent);
    imagOut[n] = productSumQuotient(b, c, -a, d, divisor, divisorExponent);
  }
}
