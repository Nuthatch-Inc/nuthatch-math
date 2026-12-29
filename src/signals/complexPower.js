import { binary64Units, binaryParts, divideBinary64Units } from '../math/binaryParts.js';
import { complexSquareInto } from './complexSquare.js';
import { logComplexMagnitude } from './logComplexMagnitude.js';
import { principalSquareRootInto } from './complexSquareRoot.js';
import { exponentialComponent } from './complexExponential.js';

// Real part of (a+ib)^3. The imaginary part is the same polynomial
// evaluated at (−b,a). Scale large squares by an exact power of two,
// leaving the outside factor large enough to recover a tiny component.
function cubeComponent(a, b) {
  if (a === 0) return 0;
  let x = Math.abs(a), y = Math.abs(b);
  const large = Math.max(x, y) > 2 ** 510;
  if (large) {
    x *= 2 ** -540;
    y *= 2 ** -540;
  }
  // Near √3, rounding either square can erase the entire difference.
  // (2x−3y)² − 3(2y−x)² = x² − 3y². Inside this interval all
  // subtractions stay on the original binary grid, and y more than
  // halves. Outside, the larger square wins by at least a quarter.
  while (x > 1.5 * y && x < 2 * y) {
    const next = 2 * y - x;
    x = (x - y) - next;
    y = next;
  }
  const difference = x * x - 3 * (y * y);
  const factor = large ? a * 2 ** 540 : a;
  const value = factor * difference;
  const result = large ? value * 2 ** 540 : value;
  if (Math.abs(result) >= (1 - 16 * Number.EPSILON) * Number.MAX_VALUE) {
    // Resolve only the narrow rounding interval at the overflow boundary.
    const half = (factor * 0.5) * difference;
    if (Math.abs(large ? half * 2 ** 540 : half) <= (1 + 16 * Number.EPSILON) * 2 ** 1023) {
      const u = binary64Units(a), v = binary64Units(b);
      return divideBinary64Units(u * (u * u - 3n * v * v), 1n << 2148n);
    }
  }
  return result;
}

// An integer power can land closer to an axis than the rounding error in
// atan. Recover both components from the stored binary fractions in that
// case. A tiny imaginary part determines which square root comes next.
function integerPowerNearAxis(a, b, n) {
  const x = binaryParts(a), y = binaryParts(b);
  const base = Math.min(x.shift, y.shift);
  let u = x.coefficient << BigInt(x.shift - base);
  let v = y.coefficient << BigInt(y.shift - base);
  let r = 1n, s = 0n;
  for (let k = Math.abs(n); k; k >>= 1) {
    if (k & 1) [r, s] = [r * u - s * v, r * v + s * u];
    if (k > 1) [u, v] = [u * u - v * v, 2n * u * v];
  }
  let divisor = 1n;
  if (n < 0) {
    divisor = r * r + s * s;
    s = -s;
  }
  // divideBinary64Units expects a numerator in units of 2^-1074.
  const shift = 1074 + base * n;
  if (shift < 0) divisor <<= BigInt(-shift);
  else {
    r <<= BigInt(shift);
    s <<= BigInt(shift);
  }
  return { a, b, real: divideBinary64Units(r, divisor), imag: divideBinary64Units(s, divisor) };
}

/** Principal power for a real exponent, into caller-owned arrays. */
export function complexPowerInto(real, imag, exponent, outReal, outImag) {
  if (exponent === 2) {
    complexSquareInto(real, imag, outReal, outImag);
    return;
  }
  if (exponent === 0.5) {
    principalSquareRootInto(real, imag, outReal, outImag);
    return;
  }
  const integer = Number.isInteger(exponent);
  // Bound exact products for small integer powers. The angular guard
  // allows for rounding the ratio, atan, multiplication and quadrant.
  const guard = integer && Math.abs(exponent) <= 32 ? 16 * Number.EPSILON * Math.abs(exponent) : 0;
  let recent;
  for (let i = 0; i < outReal.length; i++) {
    const a = real[i], b = imag[i];
    if (exponent === 0) { outReal[i] = 1; outImag[i] = 0; continue; }
    if (exponent === 1) { outReal[i] = a; outImag[i] = b; continue; }
    if (Number.isNaN(a) || Number.isNaN(b)) {
      // Only retain a zero that follows from the known axis and exponent.
      // A negative odd power may hit the real infinity marker at the origin.
      const even = exponent % 2 === 0;
      outReal[i] = a === 0 && integer && !even && exponent > 0 ? 0 : NaN;
      outImag[i] = integer && (b === 0 || (a === 0 && even)) ? 0 : NaN;
      continue;
    }
    if (!Number.isFinite(a) || !Number.isFinite(b)) {
      if (exponent === -1) {
        outReal[i] = Math.sign(a) * 0;
        outImag[i] = -Math.sign(b) * 0;
        continue;
      }
      if (exponent > 0 && exponent < 1 && (Number.isFinite(a) || Number.isFinite(b))) {
        // With one unbounded coordinate, its finite orthogonal offset fixes the limit.
        if (a === Infinity) {
          outReal[i] = Infinity; outImag[i] = Math.sign(b) * 0;
        } else {
          outReal[i] = a === -Infinity && exponent > 0.5 ? -Infinity : Infinity;
          outImag[i] = b < 0 ? -Infinity : Infinity;
        }
        continue;
      }
    } else if (exponent === 3) {
      outReal[i] = cubeComponent(a, b);
      outImag[i] = cubeComponent(-b, a);
      continue;
    }
    if (a === 0 && b === 0) {
      // Preserve the 1D singularity marker for 0 raised to a negative power.
      outReal[i] = exponent > 0 ? 0 : Infinity; outImag[i] = 0; continue;
    }
    if (b === 0 && (a >= 0 || integer)) {
      outReal[i] = Math.pow(a, exponent); outImag[i] = 0; continue;
    }
    if (a === 0 && integer) {
      const quadrant = ((exponent * Math.sign(b)) % 4 + 4) % 4;
      const magnitude = Math.pow(Math.abs(b), exponent);
      outReal[i] = quadrant === 0 ? magnitude : quadrant === 2 ? -magnitude : 0;
      outImag[i] = quadrant === 1 ? magnitude : quadrant === 3 ? -magnitude : 0;
      continue;
    }
    // Measure the argument relative to an axis or a diagonal before
    // applying the exponent. At π + a tiny offset the offset itself can
    // be smaller than one ulp of π. A spurious sign here changes the
    // branch of a subsequent square root. Keep exact zeros on the axes.
    const x = Math.abs(a), y = Math.abs(b);
    let octant, offset;
    if (y === 0 || y < .5*x) {
      octant = 0;
      offset = Math.atan(y/x);
    } else if (x === 0 || x < .5*y) {
      octant = 2;
      offset = -Math.atan(x/y);
    } else {
      octant = 1;
      // tan(θ − π/4) = (y − x)/(y + x). Halve only if the sum overflows.
      const sum = y + x;
      offset = x === y ? 0 : Number.isFinite(sum)
        ? Math.atan((y-x)/sum) : Math.atan(((y-x)*.5)/(y*.5 + x*.5));
    }
    if (a < 0) { octant = 4 - octant; offset = -offset; }
    if (b < 0) { octant = -octant; offset = -offset; } // ±0 on the cut selects +π.
    const turns = (exponent % 8) * octant * .5;
    const quadrant = Math.round(turns);
    let phase = exponent * offset + (turns - quadrant) * (Math.PI/2);

    // A small offset multiplied directly has a reliable sign. Only a
    // cancellation against a quadrant requires the Cartesian calculation.
    const quarterTurns = Math.abs(phase) * (2 / Math.PI);
    const nearest = Math.floor(quarterTurns + 0.5);
    if (Math.abs(quarterTurns - nearest) < guard && (nearest !== 0 || turns !== quadrant) &&
        Number.isFinite(a) && Number.isFinite(b)) {
      // A sampled wave can revisit each boundary many times. Keep one
      // pair per quarter turn of the unwrapped result, local to this call.
      recent ??= [];
      const slot = 2 * Math.abs(exponent) + Math.round(exponent * (octant / 2 + offset * (2 / Math.PI)));
      let value = recent[slot];
      if (!value || value.a !== a || value.b !== b) {
        value = recent[slot] = integerPowerNearAxis(a, b, exponent);
      }
      outReal[i] = value.real;
      outImag[i] = value.imag;
      continue;
    }

    // Avoid forming a magnitude that may overflow before taking its power.
    const logMagnitude = exponent * logComplexMagnitude(a, b);
    // On the diagonal z² = ±2i x². Keep exact powers of two when
    // the squared magnitude fits, including the peak of (1+i)^64.
    // Near |z| = 1, rounding 2x² before a large power can change its
    // magnitude substantially. Use the corrected log there instead.
    const squared = x === y && exponent % 2 === 0 ? (2*x)*x : 0;
    const magnitude = squared >= 2 ** -1022 && Number.isFinite(squared) && Math.abs(squared-1) >= 0.125
      ? Math.pow(squared, exponent/2) : Math.exp(logMagnitude);
    let tinyComponent;
    if (turns === quadrant && Math.abs(offset) < 2 ** -1022 &&
        x !== y && x > 0 && y > 0 && Number.isFinite(logMagnitude)) {
      // The input ratio is subnormal or rounded to zero. At this scale
      // atan(t) rounds to t. Restore the ratio before applying the radius.
      const sign = Math.sign(a) * Math.sign(b) * Math.sign(exponent) * (x > y ? 1 : -1);
      const logAngle = Math.log(Math.abs(exponent)) + Math.log(Math.min(x, y)) - Math.log(Math.max(x, y));
      phase = sign * Math.exp(logAngle);
      if (Math.abs(phase) < 2 ** -1022) tinyComponent = sign * Math.exp(logMagnitude + logAngle);
    }
    // On an exact 45° ray both components have the same magnitude. An
    // ulp of disagreement makes a fourth root raised back to the fourth
    // power miss the cut and can reverse a subsequent principal root.
    const diagonal = (x === 0 || y === 0 || x === y) && Number.isInteger(4*exponent)
      && Math.abs(turns - quadrant) === .5;
    // On an axis the component is the radius itself. Reconstructing an
    // overflowing exact power via exp(logMagnitude) can make it finite.
    const c = phase === 0 ? magnitude : diagonal ? Math.exp(logMagnitude - Math.LN2/2)
      : exponentialComponent(logMagnitude, Math.cos(phase), magnitude);
    const s = diagonal ? Math.sign(phase)*c
      : tinyComponent ?? exponentialComponent(logMagnitude, Math.sin(phase), magnitude);
    const odd = quadrant & 1;
    const cosine = (quadrant & 2) ? -c : c;
    const sine = phase === 0 && s === 0 ? 0 : ((quadrant + 1) & 2) ? -s : s;
    outReal[i] = odd ? sine : cosine;
    outImag[i] = odd ? cosine : sine;
  }
}
