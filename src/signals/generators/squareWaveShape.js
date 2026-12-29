import { binary64Units, divideBinary64Units } from '../../math/binaryParts.js';
import { sinusoidParameters, sinusoidPhaseOffset } from './sinusoidParameters.js';

export function squareWaveParameters(params = {}) {
  const result = { ...sinusoidParameters(params), bias: params.bias ?? 0 };
  if (!Number.isFinite(result.bias)) throw new RangeError('Square-wave bias must be finite.');
  return result;
}

const turn = 2 * Math.PI;

// Preserve the exact angles of the degree control, but never snap a
// neighboring radian to a crossing. Reduce large model phases like Cosine.
export function periodicPhaseAngle(phase) {
  if (Math.abs(phase) > turn) {
    const { quadrant, residual } = sinusoidPhaseOffset(phase);
    return { degrees: 90 * quadrant, residual };
  }
  const degrees = Math.round(phase * 180 / Math.PI);
  const scaled = degrees * Math.PI, stored = scaled / 180;
  // For example, at 99° multiplying the previous radian by 180 can
  // reproduce the same scaled angle. Keep that sample on its own side.
  return phase === stored || phase * 180 === scaled
    ? { degrees, residual: phase - stored } : { degrees: 0, residual: phase };
}

// acos(-b) = π/2 + asin(b). Near 0 and ±1/2, keep the displacement from
// the exact crossing rather than rounding it into a larger angle.
// tan((u-v)/2) = (sin u - sin v)/(cos u + cos v).
function edgeAngle(bias) {
  if (Math.abs(bias) === 1) return { degrees: bias === 1 ? 180 : 0, residual: 0 };
  if (Math.abs(bias) <= .25) return { degrees: 90, residual: Math.asin(bias) };
  if (Math.abs(bias) <= .75) {
    const reference = Math.sign(bias) * .5;
    const sum = Math.sqrt(1 - bias * bias) + Math.sqrt(.75);
    return { degrees: 90 + reference * 60, residual: 2 * Math.atan((bias - reference) / sum) };
  }
  return { degrees: 0, residual: Math.acos(-bias) };
}

// Convert each exact edge to the nearest sample coordinate, remembering
// which side owns that coordinate if the edge itself is unrepresentable.
function boundary(numerator, denominator) {
  const coordinate = divideBinary64Units(numerator, denominator);
  const difference = binary64Units(coordinate) * denominator - numerator;
  return { coordinate, side: difference < 0n ? -1 : difference > 0n ? 1 : 0, numerator, denominator };
}

function compare(x, edge) {
  return x < edge.coordinate ? -1 : x > edge.coordinate ? 1 : edge.side;
}

function crossings(center, period, origin, edge, bias) {
  const unit = origin.residual || edge.residual ? binary64Units(turn) : 1n;
  const angle = value => BigInt(value.degrees) * unit + 360n * binary64Units(value.residual);
  const denominator = 360n * unit, length = binary64Units(period);
  const span = denominator * length;
  const peak = denominator * binary64Units(center % period) - length * angle(origin);
  const radius = length * angle(edge);
  // Use a common half-open interval [-period/2, period/2) for both edges.
  const fold = value => {
    const r = value % span;
    return r + r >= span ? r - span : r + r < -span ? r + span : r;
  };
  const left = fold(peak - radius), right = fold(peak + radius);
  return { left: boundary(left, denominator), right: boundary(right, denominator),
    wraps: left > right || bias === 1 };
}

// The rounded endpoints locate a nearby copy of each edge. The polar
// renderer also needs the exact fractions to classify a repeated jump.
// Keep big integers out of the ordinary serializable result.
export function squareWaveFloat32Interval({ amplitude, center, width, phase, bias }, edges) {
  if (Math.abs(bias) > 1) {
    // Empty interval with no attainable crossing. Every sample is outside.
    return { amplitude: -Math.sign(bias) * amplitude, start: 0, end: 0, startSide: 1, endSide: 1 };
  }
  const { left, right, wraps } = crossings(Math.sign(width) * center, Math.abs(width),
    periodicPhaseAngle(phase), edgeAngle(bias), bias);
  // The complement of a wrapping lobe is one interval of opposite sign.
  const first = wraps ? right : left, last = wraps ? left : right;
  const start = Math.fround(first.coordinate), end = Math.fround(last.coordinate);
  edges?.push(first, last);
  return { amplitude: wraps ? -amplitude : amplitude, start, end,
    startSide: compare(start, first), endSide: compare(end, last) };
}

export function writeSquareWave(indices, { amplitude, center, width, phase, bias }, output) {
  if (Math.abs(bias) > 1) {
    const level = Math.sign(bias) * amplitude;
    for (let i = 0; i < indices.length; i++) output[i] = level;
    return;
  }
  const period = Math.abs(width), direction = Math.sign(width);
  const origin = periodicPhaseAngle(phase), edge = edgeAngle(bias);
  let i = 0;
  // Ordinary degree settings on integer grids fit exactly after multiplying
  // through by 360. The limit keeps all products and sums below 2^52.
  const limit = 2 ** 40;
  if (!origin.residual && !edge.residual && Number.isInteger(period) && period <= limit &&
      Number.isInteger(2 * center) && Math.abs(center) <= limit) {
    const shift = origin.degrees * width - 360 * center;
    const radius = edge.degrees * period, span = 360 * period;
    for (; i < indices.length; i++) {
      const x = indices[i];
      if (!Number.isInteger(x) || Math.abs(x) > limit) break;
      const t = 360 * x + shift;
      const distance = Math.abs(t - Math.floor(t / span + .5) * span);
      output[i] = distance < radius ? amplitude : distance > radius ? -amplitude : 0;
    }
    if (i === indices.length) return;
  }
  const { left, right, wraps } = crossings(direction * center, period, origin, edge, bias);
  for (; i < indices.length; i++) {
    const r = direction * (indices[i] % period);
    const x = r >= period - r ? r - period : -r > period + r ? r + period : r;
    const low = compare(x, left), high = compare(x, right);
    const inside = wraps ? low > 0 || high < 0 : low > 0 && high < 0;
    output[i] = !low || !high ? 0 : inside ? amplitude : -amplitude;
  }
}
