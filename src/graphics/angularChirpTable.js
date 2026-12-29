import { createIntervalChirpPhase, floorDivide, buildSampledChirpCurve } from './certifiedChirpPhase.js';
import { PolarChirpPrecisionError } from '../radialChirpPeriod.js';

// At |a/b| ≤ 1/2, rounding each successive power down loses less than two
// fixed-point units (a geometric series with ratio ≤ 1/4). Each alternating
// term contributes at most three units of uncertainty, the tail at most two.
function atanSeries(numerator, denominator, unit) {
  if (numerator < 0) {
    const [low, high] = atanSeries(-numerator, denominator, unit);
    return [-high, -low];
  }
  if (numerator === 0) return [0n, 0n];
  const a = BigInt(numerator), b = BigInt(denominator);
  const a2 = a * a, b2 = b * b;
  let power = unit * a / b, sum = 0n, count = 0;
  while (power) {
    const term = power / BigInt(2 * count + 1);
    sum += count % 2 ? -term : term;
    power = power * a2 / b2;
    count++;
  }
  const error = BigInt(3 * count + 2);
  return [sum - error, sum + error];
}

function gcd(a, b) {
  while (b) [a, b] = [b, a % b];
  return a;
}

// One fixed precision per angular table. Machin's identity brackets π.
// Rotation by the nearest slope k/16 makes the remaining atan series short.
function firstOctantAngles(unit) {
  const [aLow, aHigh] = atanSeries(1, 5, unit);
  const [bLow, bHigh] = atanSeries(1, 239, unit);
  const piLow = 16n * aLow - 4n * bHigh, piHigh = 16n * aHigh - 4n * bLow;
  const anchors = new Map();
  function degrees(a, b) {
    const [low, high] = atanSeries(a, b, unit);
    return [floorDivide(low * 180n * unit, low < 0n ? piLow : piHigh),
      -floorDivide(-high * 180n * unit, high < 0n ? piHigh : piLow)];
  }
  return (a, b) => {
    if (a === 0) return [0n, 0n];
    if (a === b) return [45n * unit, 45n * unit];
    const k = Math.round(16 * a / b);
    if (!anchors.has(k)) {
      if (k <= 8) anchors.set(k, degrees(k, 16));
      else {
        const [low, high] = degrees(16 - k, 16 + k);
        anchors.set(k, [45n * unit - high, 45n * unit - low]);
      }
    }
    const [baseLow, baseHigh] = anchors.get(k);
    const [low, high] = degrees(16 * a - k * b, 16 * b + k * a);
    return [baseLow + low, baseHigh + high];
  };
}

export function buildAngularChirpTable(request) {
  const { w, h, centered, precision } = request;
  const unit = 1n << BigInt(precision);
  const octant = firstOctantAngles(unit);
  const reduce = createIntervalChirpPhase(request);
  function phase(low, high) {
    const value = reduce(low, high, precision);
    if (value === null) throw new PolarChirpPrecisionError('Could not certify the angular chirp within this grid’s precision budget.');
    return value;
  }
  const x0 = centered ? Math.floor(w / 2) : 0;
  const y0 = centered ? Math.floor(h / 2) : 0;
  const right = w - 1 - x0, top = h - 1 - y0;
  const maxX = Math.max(x0, right), maxY = Math.max(y0, top);
  // Round each component on upload. Rounding the angle here can turn
  // phases just to either side of a quarter turn into the same axis.
  const data = new Float64Array(w * h);
  const quarter = 90n * unit, half = 180n * unit;
  data[y0 * w + x0] = phase(0n, 0n); // The origin has angle zero.

  // Every nonzero pixel lies on exactly one primitive integer ray. Write all
  // of its multiples while the certified angle is live. No per-ray cache.
  function fill(x, y, value) {
    for (let col = x0 + x, row = y0 + y; col >= 0 && col < w && row >= 0 && row < h; col += x, row += y) {
      data[row * w + col] = value;
    }
  }
  // At center zero an even power maps an interval and its reflection
  // to the same enclosure. Odd powers and shifted centers need both signs.
  const even = request.center === 0 && request.exponent % 2 === 0;
  function verticalPair(x, y, low, high) {
    const upper = y <= top ? phase(low, high) : null;
    if (upper !== null) fill(x, y, upper);
    if (y > 0 && y <= y0) fill(x, -y, even && upper !== null ? upper : phase(-high, -low));
  }
  function quadrant(x, y, low, high) {
    if (x <= right) verticalPair(x, y, low, high);
    // The negative horizontal axis is +180°, including for shifted chirps.
    if (x > 0 && x <= x0) verticalPair(-x, y, half - high, half - low);
  }
  const longest = Math.max(maxX, maxY), shortest = Math.min(maxX, maxY);
  for (let b = 1; b <= longest; b++) {
    for (let a = 0; a <= Math.min(b, shortest); a++) {
      if (gcd(a, b) !== 1) continue;
      const [low, high] = octant(a, b);
      if (b <= maxX) quadrant(b, a, low, high);
      if (b <= maxY && b !== a) quadrant(a, b, quarter - high, quarter - low);
    }
  }
  const curve = buildSampledChirpCurve(request, reduce);
  return { data, curve };
}
