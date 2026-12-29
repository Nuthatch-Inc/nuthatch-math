import { binary64Units, binary64UnitDivider } from '../math/binaryParts.js';
import { normalizedSinc } from './sincKernel.js';

/** Sample an integer tap after extending the discrete sequence at its boundary.
 * Mirror is whole-sample symmetric: endpoints are not duplicated (…2,1,0,1,2…).
 */
function sampleTap(data, index, fillMode) {
  const n = data.length;
  if (index >= 0 && index < n) return data[index];
  switch (fillMode) {
    case 'wrap':
      return data[((index % n) + n) % n];
    case 'mirror': {
      if (n === 1) return data[0];
      const period = 2 * (n - 1);
      const i = ((index % period) + period) % period;
      return data[i < n ? i : period - i];
    }
    case 'nearest':
      return data[index < 0 ? 0 : n - 1];
    default:
      return 0;
  }
}

// An exceptional blend can be rounded once using the exact tap and weight
// integers. Reuse the divider; every binary64 fraction is in units of 2^-1074.
const weightUnit = 1n << 1074n;
const roundBlend = binary64UnitDivider(weightUnit);

function exactBlend(near, far, weight) {
  const start = binary64Units(near);
  return roundBlend(start * weightUnit + (binary64Units(far) - start) * binary64Units(weight));
}

/** Blend two taps at a fraction in [0, 1]. Exact knots ignore unused neighbors. */
export function linearTapBlend(a, b, t) {
  if (t === 0) return a;
  if (t === 1) return b;
  if (a === b) return a === 0 ? a + b : a;
  if (!Number.isFinite(a) || !Number.isFinite(b)) return a * (1 - t) + b * t;
  if (t === .5) {
    const sum = a + b;
    return Number.isFinite(sum) ? sum / 2 : a / 2 + b / 2;
  }

  // Add a small correction to the nearer tap. This retains the side of a
  // rounding midpoint even when multiplying and summing two weights would not.
  const near = t < .5 ? a : b, far = t < .5 ? b : a;
  const weight = t < .5 ? t : 1 - t;
  const difference = far - near;
  // At a sign change the nearer endpoint can still be far from the answer.
  // Around the middle, form the offset from the midpoint of the two taps.
  const useMidpoint = weight >= .25 && ((a < 0 && b > 0) || (a > 0 && b < 0));
  const base = useMidpoint ? (a + b) / 2 : near;
  const correction = useMidpoint ? (t - .5) * (b - a) : weight * difference;
  const value = base + correction;
  // Guard subnormal rounding, an overflowing slope, and near-cancellation
  // where rounding the slope or correction could erase the remaining sample.
  if (!Number.isFinite(difference) || Math.max(Math.abs(near), Math.abs(far)) <= 2 ** -1021 ||
      Math.abs(value) < 2 ** -24 * Math.abs(correction)) return exactBlend(near, far, weight);
  if (a === 0) return b * t;
  return value;
}

// Catmull-Rom equals the linear interpolation between the middle taps plus
// a correction from their second differences. Constant taps have zero correction.
function cubicBlend(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const slope = p2 - p1;
  const linear = t <= .5 ? p1 + t * slope : p2 - u * slope;
  const curvature = u * ((p1 - p0) - slope) + t * (slope - (p3 - p2));
  return linear + .5 * t * u * curvature;
}

export function catmullRomSample(p0, p1, p2, p3, t) {
  if (t === 0) return p1;
  if (t === 1) return p2;
  const value = cubicBlend(p0, p1, p2, p3, t);
  if (Number.isFinite(value)) return value;
  // Opposite-signed finite taps can overflow their differences. Scaling by a
  // power of two leaves headroom for every intermediate when 0 <= t <= 1.
  return 16 * cubicBlend(p0 / 16, p1 / 16, p2 / 16, p3 / 16, t);
}

const RADIUS = 8;
// Reduce angles into [−π/2, π/2] so the endpoint zeros are exact.
const ANGLE = Math.PI / RADIUS;
const SIN = Float64Array.from({ length: RADIUS + 1 }, (_, j) => Math.sin(ANGLE * Math.min(j, RADIUS - j)));
const COS = Float64Array.from({ length: RADIUS + 1 }, (_, j) => Math.sin(ANGLE * (RADIUS/2 - j)));

// One small phase table per Transform executor. Both channels, uniform
// translations and half-step stretches can share the same weights.
export class Lanczos8Kernel {
  weights = new Float64Array(2 * RADIUS);
  phase = -1;
  total = 0;

  prepare(f) {
    if (this.phase === f) return;
    // Distances from the nearest knot come in pairs a = j+f, b = j+1-f.
    // The numerators of sinc(a) and sinc(b) both equal (-1)^j sin(πf).
    // Divide all weights by sinc(f). This keeps tiny distances to integer
    // zeros, even if 1-f rounds to 1. Compute the window sinc(d/8) by
    // angle addition, sharing two trig evaluations among all 16 taps.
    const first = normalizedSinc(f / RADIUS);
    const phase = ANGLE * f;
    const s = phase * first, c = Math.cos(phase);
    let total = 0;
    for (let j = 0; j < RADIUS; j++) {
      const a = j + f, b = j + 1 - f;
      const factor = (j % 2 ? -f : f) / ANGLE;
      const left = j === 0 ? first : factor * (SIN[j]*c + COS[j]*s) / (a*a);
      const right = f === .5 ? left : factor * (SIN[j+1]*c - COS[j+1]*s) / (b*b);
      this.weights[2*j] = left;
      this.weights[2*j+1] = right;
      total += left + right;
    }
    // Include every tap even under zero fill, preserving the same boundary rule.
    this.total = total;
    this.phase = f;
  }
}

// Delay the final exponent until the gain has been applied. A finite cubic
// or sinc overshoot may fit after attenuation, and a fractional subnormal
// sample can become representable after amplification.
function blendScale(peak) {
  if (peak > 2 ** 1019 && Number.isFinite(peak)) return 1/32;
  if (peak > 0 && peak < 2 ** -970) return 2 ** 512;
  return 1;
}

function lanczosBlend(data, knot, direction, fill, kernel, gain, scale = 1) {
  const first = sampleTap(data, knot, fill);
  let constant = true, peak = 0, sum = 0;
  for (let j = 0; j < RADIUS; j++) {
    const a = j === 0 ? first : sampleTap(data, knot - direction*j, fill);
    const b = sampleTap(data, knot + direction*(j + 1), fill);
    constant &&= a === first && b === first;
    peak = Math.max(peak, Math.abs(a), Math.abs(b));
    // Pair across the interval to cancel antisymmetric taps at a midpoint.
    sum += (a * scale) * kernel.weights[2*j] + (b * scale) * kernel.weights[2*j+1];
  }
  if (constant) return first * gain;
  if (scale === 1) {
    const factor = blendScale(peak);
    if (factor !== 1) return lanczosBlend(data, knot, direction, fill, kernel, gain, factor);
  }
  return sum / kernel.total * gain / scale;
}

/** Pass a reusable Lanczos8Kernel to avoid per-sample allocations. Boundary handling
 * belongs to each integer tap, including taps straddling the last sample.
 * Short records retain the existing cubic-to-linear fallback.
 */
export function sampleInterpolated1D(data, x, interpolation = 'linear', fillMode = 'zero', kernel, gain = 1) {
  if (data.length === 0) return 0;
  // All taps lie in the constant extension here. This also handles a finite
  // translation divided by a small width overflowing the source coordinate.
  const radius = interpolation === 'lanczos8' ? RADIUS : 2;
  if (x <= -radius || x >= data.length - 1 + radius) {
    if (fillMode === 'zero') return 0 * gain;
    if (fillMode === 'nearest') return data[x < 0 ? 0 : data.length - 1] * gain;
  }
  if (interpolation === 'nearest') return sampleTap(data, Math.round(x), fillMode) * gain;
  if (interpolation === 'lanczos8') {
    const knot = Math.round(x);
    if (x === knot) return sampleTap(data, knot, fillMode) * gain;
    kernel ??= new Lanczos8Kernel();
    kernel.prepare(Math.abs(x - knot));
    return lanczosBlend(data, knot, x < knot ? -1 : 1, fillMode, kernel, gain);
  }
  const i = Math.floor(x), t = x - i;
  const p1 = sampleTap(data, i, fillMode);
  if (t === 0) return p1 * gain;
  const p2 = sampleTap(data, i + 1, fillMode);
  if (interpolation !== 'cubic' || data.length < 4) {
    if (Math.abs(gain) > 1 && Math.max(Math.abs(p1), Math.abs(p2)) < 2 ** -970) {
      const scale = 2 ** 512;
      return linearTapBlend(p1 * scale, p2 * scale, t) * gain / scale;
    }
    return linearTapBlend(p1, p2, t) * gain;
  }
  const p0 = sampleTap(data, i - 1, fillMode), p3 = sampleTap(data, i + 2, fillMode);
  if (gain !== 1) {
    const s = blendScale(Math.max(Math.abs(p0), Math.abs(p1), Math.abs(p2), Math.abs(p3)));
    if (s !== 1) return catmullRomSample(p0*s, p1*s, p2*s, p3*s, t) * gain / s;
  }
  return catmullRomSample(p0, p1, p2, p3, t) * gain;
}
