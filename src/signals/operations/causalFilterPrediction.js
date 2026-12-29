import { additionResidual, binary64Units, divideBinary64Units, productResidual } from '../../math/binaryParts.js';

// Each product is an integer multiple of 2^-2148. Keep the ordinary
// terms in short floating-point expansions, including the low parts of
// products and sums. The low parts can determine the sign of the fit
// even when two rounded products cancel.
class ProductSum {
  parts = [];
  count = 0;
  wide = 0n;

  add(value) {
    let kept = 0;
    const parts = this.parts;
    for (let i = 0; i < this.count; i++) {
      const term = parts[i], sum = value + term;
      const rest = additionResidual(value, term, sum);
      if (rest) parts[kept++] = rest;
      value = sum;
    }
    if (value) parts[kept++] = value;
    this.count = kept;
  }

  product(a, b) {
    if (!a || !b) return;
    // Within ±450 binary exponents the lowest product bit is at
    // least 2^-1004 and even 2^54 terms sum below overflow. Align
    // more extreme samples directly in the same integer units.
    if (Math.abs(a) < 2 ** -450 || Math.abs(b) < 2 ** -450 ||
        Math.abs(a) > 2 ** 450 || Math.abs(b) > 2 ** 450) {
      this.wide += binary64Units(a) * binary64Units(b);
      return;
    }
    const high = a * b, low = productResidual(a, b, high);
    if (low) this.add(low);
    this.add(high);
  }

  units() {
    let sum = 0n;
    for (let i = 0; i < this.count; i++) sum += binary64Units(this.parts[i]);
    return this.wide + (sum << 1074n);
  }
}

function samples(values) {
  return Array.isArray(values) || (ArrayBuffer.isView(values) && Number.isSafeInteger(values.length));
}

// Both sums (or determinants) have the same units. Scale their ratio into
// the 2^-1074 units expected by the shared nearest-even divider.
function slope(numerator, denominator) {
  const coefficient = divideBinary64Units(numerator << 1074n, denominator);
  if (!Number.isFinite(coefficient) || (coefficient === 0 && numerator !== 0n)) {
    throw new RangeError('The fitted prediction coefficient is outside the supported range.');
  }
  return coefficient;
}

function residualFilter(first, second = 0) {
  return { b0: 1, b1: first === 0 ? 0 : -first, b2: second === 0 ? 0 : -second, a1: 0, a2: 0 };
}

/** Predict the next value from one or two past samples, with real
 * coefficients shared across channels. Fit only complete histories
 * in stored order, with no wrap, intercept or assumed startup samples.
 */
export function predictionSection(real, imag, pastSamples = 1) {
  if (pastSamples !== 1 && pastSamples !== 2) throw new RangeError('Choose one or two previous samples.');
  if (!samples(real) || (imag != null && (!samples(imag) || imag.length !== real.length))) {
    throw new RangeError('Use sample arrays of equal length for prediction.');
  }
  const two = pastSamples === 2;
  if (two && real.length < 3) throw new RangeError('Two previous samples require a record of at least three samples.');
  if (real.length < 2) throw new RangeError('Prediction needs at least two samples.');

  const cross = new ProductSum(), energy = new ProductSum();
  const olderCross = two && new ProductSum(), olderEnergy = two && new ProductSum(), overlap = two && new ProductSum();
  for (const channel of imag == null ? [real] : [real, imag]) {
    let previous = 0, older = 0;
    for (let i = 0; i < channel.length; i++) {
      const current = channel[i];
      if (!Number.isFinite(current)) throw new RangeError('Prediction needs finite samples.');
      if (i >= pastSamples) {
        cross.product(previous, current);
        energy.product(previous, previous);
        if (two) {
          olderCross.product(older, current);
          olderEnergy.product(older, older);
          overlap.product(previous, older);
        }
      }
      older = previous;
      previous = current;
    }
  }
  const a = energy.units(), u = cross.units();
  if (!two) {
    if (!a) throw new RangeError('Prediction needs a nonzero sample before the last sample.');
    const coefficient = slope(u, a);
    return { params: residualFilter(coefficient), coefficient, pairs: real.length - 1 };
  }

  // Solve [a c; c b] q = [u v] with exact integer determinants. In a
  // nearly geometric record a floating subtraction can erase all of D.
  const b = olderEnergy.units(), c = overlap.units(), v = olderCross.units();
  const determinant = a * b - c * c;
  if (!determinant) {
    throw new RangeError('These samples cannot determine two coefficients. Try one previous sample or a more varied signal.');
  }
  const first = slope(b * u - c * v, determinant);
  const second = slope(a * v - c * u, determinant);
  return { params: residualFilter(first, second), coefficients: [first, second], triples: real.length - 2 };
}
