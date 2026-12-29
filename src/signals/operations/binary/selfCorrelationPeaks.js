import { binary64Units, hasLargerMagnitude } from '../../../math/binaryParts.js';

// Predecessor of 1 in the destination precision. A one-byte destination
// is integral; the ordinary untyped sample array uses binary64.
const belowOneByBytes = { 1: 0, 2: 1 - 2 ** -11, 4: 1 - 2 ** -24, 8: 1 - 2 ** -53 };

function belowOne(real, imag) {
  return belowOneByBytes[Math.min(real.BYTES_PER_ELEMENT ?? 8, imag.BYTES_PER_ELEMENT ?? 8)];
}

// Longest matching prefix at each sample, using the consumed FFT scratch.
// A record tiles its circular grid only when the tile length divides N.
function exactCircularPeriod({ real, imag }, prefix) {
  prefix[0] = 0;
  let matched = 0;
  for (let i = 1; i < real.length; i++) {
    while (matched && (real[i] !== real[matched] || imag[i] !== imag[matched])) {
      matched = prefix[matched - 1];
    }
    if (real[i] === real[matched] && imag[i] === imag[matched]) matched++;
    prefix[i] = matched;
  }
  const period = real.length - matched;
  return real.length % period === 0 ? period : real.length;
}

// Equality in Cauchy–Schwarz requires the shifted signal to be a unit
// multiple of the original. Repeating the shift returns to the start.
// The multiplier is a ratio of finite binary complex samples, so it is
// a root of unity in Q(i): exactly 1, -1, i or -i. For least period p,
// a sign change can only occur at p/2 and a quarter turn at ±p/4.
function phaseStep({ real, imag }, period) {
  if (period % 2) return 0;
  const half = period / 2;
  for (let i = 0; i < half; i++) {
    if (real[i + half] !== -real[i] || imag[i + half] !== -imag[i]) return 0;
  }
  if (half % 2) return 2;
  // The second half is already known to be the negative of the first.
  const quarter = half / 2;
  let positive = true, negative = true;
  for (let i = 0; i < quarter; i++) {
    positive &&= real[i + quarter] === -imag[i] && imag[i + quarter] === real[i];
    negative &&= real[i + quarter] === imag[i] && imag[i + quarter] === -real[i];
    if (!positive && !negative) return 2;
  }
  return positive ? 1 : -1;
}

const realAxis = [1, 0, -1, 0];
const imagAxis = [0, 1, 0, -1];

// Reserve the unit circle for exact matches, even if rounding to nearest
// would put a distinct shift on it. Keep every interior coefficient intact.
function keepInside(real, imag, k, limit) {
  const a = real[k], b = imag[k];
  if (Math.abs(a) + Math.abs(b) < 1 || !Number.isFinite(a) || !Number.isFinite(b)) return;
  if (Math.abs(a) >= 1) real[k] = Math.sign(a) * limit;
  if (Math.abs(b) >= 1) imag[k] = Math.sign(b) * limit;
  if (hasLargerMagnitude(1, 0, real[k], imag[k])) return;
  const scale = limit / Math.hypot(real[k], imag[k]);
  real[k] *= scale;
  imag[k] *= scale;
  // The destination may round one component back up. Compare the stored
  // pair exactly, as Threshold does, and move the larger component inward.
  while (!hasLargerMagnitude(1, 0, real[k], imag[k])) {
    const larger = Math.abs(real[k]) >= Math.abs(imag[k]) ? real : imag;
    larger[k] -= Math.sign(larger[k]) * (1 - limit);
  }
}

// A normalized cross-correlation has unit magnitude exactly when the
// shifted nonzero samples are proportional. For short records compare
// f[k] g[0] = f[0] g[k] at the occupied positions, without division.
function proportionalAtLag(signal, reference, left, right, lag, wrap) {
  if (!left || !right || left.length !== right.length) return false;
  const n = signal.real.length;
  let a, b, c, d;
  for (const i of left) {
    const j = wrap ? (i - lag + n) % n : i - lag;
    if (!right.includes(j)) return false;
    if (left.length === 1) return true;
    const x = binary64Units(signal.real[i]), y = binary64Units(signal.imag[i]);
    const u = binary64Units(reference.real[j]), v = binary64Units(reference.imag[j]);
    if (i === left[0]) {
      a = x; b = y; c = u; d = v;
    } else if (x * c - y * d !== a * u - b * v || x * d + y * c !== a * v + b * u) return false;
  }
  return true;
}

export function resolveShortPeak(signal, reference, left, right, lag, wrap, { real, imag }, k) {
  resolveUnitPeak(real, imag, k, proportionalAtLag(signal, reference, left, right, lag, wrap));
}

export function resolveUnitPeak(real, imag, k, matched) {
  const limit = belowOne(real, imag);
  if (!matched) {
    keepInside(real, imag, k, limit);
    return;
  }
  const length = Math.hypot(real[k], imag[k]);
  real[k] /= length;
  imag[k] /= length;
  // Rounding the unit direction can put the stored pair just inside
  // the circle. Preserve the exact match for a magnitude threshold of 1.
  while (hasLargerMagnitude(1, 0, real[k], imag[k])) {
    const larger = Math.abs(real[k]) >= Math.abs(imag[k]) ? real : imag;
    larger[k] += Math.sign(larger[k]) * (1 - limit);
  }
}

// The FFT input scratch has been consumed. Use it for the prefix table
// and then visit each lag once, with the origin in the displayed order.
export function resolveCircularPeaks(input, { real, imag }, origin, scratch) {
  const period = exactCircularPeriod(input, scratch);
  const step = phaseStep(input, period);
  const stride = step === 0 ? period : step === 2 ? period / 2 : period / 4;
  let match = origin % stride;
  let quadrant = -Math.floor(origin / stride) * step;
  const limit = belowOne(real, imag);
  for (let k = 0; k < real.length; k++) {
    if (k === match) {
      real[k] = realAxis[quadrant & 3];
      imag[k] = imagAxis[quadrant & 3];
      match += stride;
      quadrant += step;
    } else {
      keepInside(real, imag, k, limit);
    }
  }
}
