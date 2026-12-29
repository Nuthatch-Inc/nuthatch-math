import { besselJ0, besselJ1 } from '../../methods/bessel/bessel.mjs';
export { besselJ0, besselJ1 };

// Half-integer orders use the two elementary seeds in DLMF 10.16.1.
// m is the integer part of the order. For negative x the continuation
// is imaginary. The real generator has no value there.
function besselHalf(m, x) {
  if (x < 0) return NaN;
  if (x === 0) return 0;
  if (x < 1) {
    let term = Math.sqrt(2 / Math.PI) * Math.sqrt(x);
    for (let k = 1; k <= m; k++) term *= x / (2*k+1);
    let sum = term;
    for (let k = 1; k <= 16; k++) {
      term *= -x*x / (4*k*(m+k+0.5));
      sum += term;
      if (Math.abs(term) <= Number.EPSILON * Math.abs(sum)) break;
    }
    return sum;
  }

  const envelope = Math.sqrt(2 / Math.PI / x);
  const positive = envelope * Math.sin(x);
  if (m === 0) return positive;
  const negative = envelope * Math.cos(x);
  if (x > m + 0.5) {
    let previous = negative, current = positive;
    for (let k = 0; k < m; k++) {
      const next = (2*k+1)/x * current - previous;
      previous = current;
      current = next;
    }
    return current;
  }

  // Miller recurrence. Recover the scale with the larger seed so that
  // a zero of either sine or cosine cannot make the normalization singular.
  const start = m + Math.ceil(Math.sqrt(40*m)) + 10;
  let next = 0, current = 1, selected = 0;
  for (let k = start; k >= 0; k--) {
    const previous = (2*k+1)/x * current - next;
    next = current;
    current = previous;
    if (Math.abs(current) > 1e100) {
      next *= 1e-100;
      current *= 1e-100;
      selected *= 1e-100;
    }
    if (k === m) selected = next;
  }
  return Math.abs(positive) > Math.abs(negative)
    ? selected / next * positive
    : selected / current * negative;
}

/** For integer orders, evaluate J_n(x). Use forward recurrence only in its stable region.
 * Below the turning point, Miller's backward recurrence selects the decaying
 * solution, normalized by J_0 + 2(J_2 + J_4 + ...) = 1.
 * See https://dlmf.nist.gov/10.74.iv and https://dlmf.nist.gov/10.6.
 */
export function besselJn(n, x) {
  // Validate before entering a recurrence. Rounding an unsupported order can
  // return a plausible answer for a different function. Infinity cannot count down.
  if (Math.abs(n) > 100 || !Number.isInteger(n)) {
    if (n > 0 && n < 100 && typeof n === 'number' && n % 1 === 0.5) return besselHalf(Math.floor(n), x);
    throw new RangeError('Use an integer from −100 to 100 or a positive half-integer below 100.');
  }
  const order = Math.abs(n);
  const ax = Math.abs(x);
  if (order === 0) return besselJ0(x);
  if (ax === 0) return 0;
  const sign = (order % 2 && ((x < 0) !== (n < 0))) ? -1 : 1;
  if (order === 1) return sign * besselJ1(ax);

  // A short series avoids overflow in recurrence coefficients at tiny x and
  // retains small legitimate values instead of applying a magnitude cutoff.
  if (ax < 1) {
    let term = 1;
    for (let k = 1; k <= order; k++) term *= ax / (2*k);
    let sum = term;
    const ratio = -ax*ax/4;
    for (let k = 1; k <= 16; k++) {
      term *= ratio / (k*(order+k));
      sum += term;
      if (Math.abs(term) <= Math.abs(sum)*Number.EPSILON) break;
    }
    return sign * sum;
  }
  if (ax > order) {
    let previous = besselJ0(ax), current = besselJ1(ax);
    for (let k = 1; k < order; k++) {
      const next = 2*k/ax*current-previous;
      previous = current;
      current = next;
    }
    return sign * current;
  }

  const start = 2*Math.ceil((order+Math.sqrt(40*order)+10)/2);
  let next = 0, current = 1, selected = 0, evenSum = 0;
  for (let k = start; k >= 1; k--) {
    const previous = 2*k/ax*current-next;
    next = current;
    current = previous;
    if (Math.abs(current) > 1e100) {
      current *= 1e-100; next *= 1e-100;
      selected *= 1e-100; evenSum *= 1e-100;
    }
    if (k === order) selected = next;
    if (k % 2 === 1) evenSum += current;
  }
  return sign * selected / (2*evenSum-current);
}
