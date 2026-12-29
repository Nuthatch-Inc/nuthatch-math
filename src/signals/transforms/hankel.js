import { besselJn } from '../../math/bessel.js';
import { BesselJ1Grid } from '../../../methods/bessel/bessel.mjs';

// A unit-spaced diameter of N samples represents a disk of radius N/2.
// Order zero uses an analytic primitive on every constant annulus.
// At bin k the frequency is |k|/N cycles per sample, with no FFT divisor.
export const HANKEL_MAX_LENGTH = 2048;
export const HANKEL_MAX_ORDER = 36;
export const HANKEL_ANGULAR_MAX_LENGTH = 512;

// Inverse synthesis integrates frequency rings of width 1/N. Changing
// variables from frequency ρ to bin k = Nρ gives ρ dρ = k dk / N².
// The same disk weights and GEMM workspace serve both directions.
function hankelDivisor(n, inverse) {
  return inverse ? n * n : 1;
}

export function hankelOrderError(order) {
  return Number.isInteger(order) && order >= 0 && order <= HANKEL_MAX_ORDER
    ? null : 'Angular order must be an integer from 0 to ' + HANKEL_MAX_ORDER + '.';
}

export function validateHankelLength(n, order = 0) {
  const error = hankelOrderError(order);
  if (error) throw new RangeError(error);
  const max = order ? HANKEL_ANGULAR_MAX_LENGTH : HANKEL_MAX_LENGTH;
  if (!Number.isInteger(n) || n < 1 || n > max) {
    throw new RangeError(order
      ? 'For nonzero angular order, choose 1 to ' + max + ' samples in Operator 1D.'
      : 'Hankel transform supports 1 to ' + max + ' samples.');
  }
}

// At zero frequency the weight is the area of the ring. Subtract the
// exactly representable squared radii before rounding the product with π.
// Subtracting two rounded disk areas loses precision near the outer edge.
function ringArea(n, j) {
  const a = Math.max(0, j - .5);
  const b = Math.min(n / 2, j + .5);
  return Math.PI * (b * b - a * a);
}

// Every boundary lies at an integer number of half samples. Sharing the
// resulting 2n phases avoids rounding a large angle independently at
// each edge of a ring. Keep only the latest grid (at most 64 KiB).
let phases;
function diskAtNonzeroFrequency(radius, bin, n) {
  if (phases?.n !== n) {
    validateHankelLength(n);
    phases = new BesselJ1Grid(n);
  }
  return radius * phases.at(bin, 2 * radius) / (bin / n);
}

// Positive nodes and weights of 8-point Gauss–Legendre quadrature.
// Across a unit ring the Bessel argument varies by at most π. For high
// orders near the origin r J_m(c r) grows like r^(m+1), so subdivide
// those first rings to retain the relative size of weak coefficients.
const nodes = [.1834346424956498, .525532409916329, .7966664774136267, .9602898564975363];
const quadrature = [.362683783378362, .3137066458778873, .2223810344533745, .1012285362903763];

function angularRing(order, n, k, j) {
  if (!k) return 0;
  const omega = 2 * Math.PI * k / n;
  const a = Math.max(0, j - .5);
  const b = Math.min(n / 2, j + .5);
  const parts = order <= 12 || j > 3 ? 1 : j < 2 ? 4 : 2;
  const h = (b - a) / (2 * parts);
  let sum = 0;
  for (let p = 0; p < parts; p++) {
    const center = a + (2*p + 1) * h;
    for (let t = 0; t < nodes.length; t++) {
      const distance = h * nodes[t];
      const l = center - distance, r = center + distance;
      sum += quadrature[t] * (l * besselJn(order, omega*l) + r * besselJn(order, omega*r));
    }
  }
  return 2 * Math.PI * h * sum;
}

// The angular factor exp(±imθ) contributes (−i)^m on analysis and i^m
// on synthesis. Keep the quarter turns exact, including zero components.
export function hankelQuarterTurns(order, inverse) {
  return (inverse ? order : -order) & 3;
}

const workspaceKey = (n, order) => n * (HANKEL_MAX_ORDER + 1) + order;

// Matrix can ask for rings absent from the signal. Keep the expensive
// angular integrals it visits with this size and order, across tab changes.
function matrixRing(entry, n, order, bin, j) {
  if (!entry) return angularRing(order, n, bin, j);
  const columns = entry.matrixColumns ??= [];
  const column = columns[j] ??= new Float64Array(Math.floor(n / 2) + 1).fill(NaN);
  if (Number.isNaN(column[bin])) column[bin] = angularRing(order, n, bin, j);
  return column[bin];
}

// Expand the fold onto the original samples. The Matrix view uses the live
// weights when available, without retaining a view into a growable WASM heap.
export function hankelCoefficient(n, origin, row, column, inverse = false, order = 0) {
  const r = Math.abs(column - origin);
  const j = Math.min(r, n - r);
  const k = Math.abs(row - origin);
  const bin = Math.min(k, n - k);
  const entry = cache.get(workspaceKey(n, order));
  const area = entry && j >= entry.first && j < entry.end
    ? entry.weights.data64F[bin * entry.count + j - entry.first]
    : order ? matrixRing(entry, n, order, bin, j)
    : !bin ? ringArea(n, j)
    : diskAtNonzeroFrequency(Math.min(n / 2, j + .5), bin, n)
      - diskAtNonzeroFrequency(Math.max(0, j - .5), bin, n);
  return (j === 0 || 2*j === n ? area : area / 2) / hankelDivisor(n, inverse);
}

// Only synchronous, private WASM scratch is shared. Two sizes fit the
// common linked-editor case. At most 12 MiB across weights and both channels,
// including an 8.05 MiB matrix and vectors for the largest picker setting.
const cache = new Map();
const MAX_BYTES = 12 * 1024 * 1024;

function dispose(entry) {
  for (const mat of entry.mats) mat.delete();
}

function release(key) {
  dispose(cache.get(key));
  cache.delete(key);
}

export function clearHankelWorkspaces() {
  phases = undefined;
  for (const key of cache.keys()) release(key);
}

if (import.meta.hot) import.meta.hot.dispose(clearHankelWorkspaces);

// Reuse the overlapping radii when a ring moves or an aperture grows.
// Only the columns for [work.first, work.end) contain initialized weights.
function coverRings(work, n, order, first, end, previous = work) {
  if (previous === work && work.first <= first && work.end >= end) return;
  const { count, weights } = work;
  const values = weights.data64F;
  const prior = previous === work ? values : previous.weights.data64F;
  const left = Math.max(first, previous.first), right = Math.min(end, previous.end);
  function fill(k, offset, lo, hi) {
    if (lo >= hi) return;
    if (order) {
      for (let j = lo; j < hi; j++) values[offset + j] = angularRing(order, n, k, j);
      return;
    }
    if (!k) {
      for (let j = lo; j < hi; j++) values[offset + j] = ringArea(n, j);
      return;
    }
    let inside = lo ? diskAtNonzeroFrequency(lo - .5, k, n) : 0;
    for (let j = lo; j < hi; j++) {
      const outside = diskAtNonzeroFrequency(Math.min(n / 2, j + .5), k, n);
      values[offset + j] = outside - inside;
      inside = outside;
    }
  }
  for (let k = 0; 2*k <= n; k++) {
    const offset = k * count - first;
    if (left < right) {
      const old = k * previous.count - previous.first;
      if (prior !== values) values.set(prior.subarray(old + left, old + right), offset + left);
      else if (first !== previous.first) values.copyWithin(offset + left, old + left, old + right);
      fill(k, offset, first, left);
      fill(k, offset, right, end);
    } else {
      fill(k, offset, first, end);
    }
  }
  work.first = first;
  work.end = end;
}

function workspace(cv, n, order, first, end) {
  const key = workspaceKey(n, order);
  const m = Math.floor(n / 2) + 1;
  let hit = cache.get(key);
  if (hit && hit.cv !== cv) {
    release(key);
    hit = null;
  }
  if (hit && hit.count >= end - first) {
    coverRings(hit, n, order, first, end);
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  // Grow only when the occupied interval widens. Extra space is unfilled.
  const count = Math.min(m, Math.max(end - first, hit ? hit.count * 2 : 0));
  cache.delete(key);
  // Reserve room for optional Matrix columns even before opening the tab.
  // Angular orders stop at 512 samples, so this adds at most 516 KiB.
  const bytes = 8 * (m * count + 2 * (m + count) + (order ? m * m : 0));
  if (cache.size === 2) release(cache.keys().next().value);
  const older = cache.values().next().value;
  if (older && bytes + older.bytes > MAX_BYTES) release(older.key);
  // Count both allocations during growth. Recompute if the old matrix
  // would push the workspace over budget while its replacement is built.
  if (hit && hit.bytes + bytes + (cache.values().next().value?.bytes ?? 0) > MAX_BYTES) {
    dispose(hit);
    hit = null;
  }

  const mats = [];
  try {
    const weights = new cv.Mat(m, count, cv.CV_64FC1);
    mats.push(weights);
    const input = new cv.Mat(count, 2, cv.CV_64FC1);
    mats.push(input);
    const result = new cv.Mat(m, 2, cv.CV_64FC1);
    mats.push(result);
    const empty = new cv.Mat();
    mats.push(empty);

    // Acquire heap views after allocating. Memory growth invalidates earlier views.
    const entry = { cv, key, bytes, count, first: 0, end: 0, weights, input, result, empty, mats };
    coverRings(entry, n, order, first, end, hit ?? entry);
    cache.set(key, entry);
    return entry;
  } catch (error) {
    for (const mat of mats) mat.delete();
    throw error;
  } finally {
    if (hit) dispose(hit);
  }
}

function foldedGain(samples, origin, span) {
  // Use separate exact powers of two so a strong component cannot flush
  // its weak partner. The largest possible disk area is below 2²².
  const n = samples.length;
  let peak = 0;
  for (let j = 0; 2*j <= n; j++) {
    const a = samples[(origin+j) % n], b = samples[(origin-j+n) % n];
    if (!Number.isFinite(a) || !Number.isFinite(b)) throw new RangeError('Hankel transform requires finite samples.');
    // Estimate the range after folding. Two large opposite values cancel
    // exactly and should not force a tiny central sample to scale down.
    const total = a + b;
    if (total === 0) continue;
    peak = Math.max(peak, Math.abs(total));
    span.first = Math.min(span.first, j);
    span.end = Math.max(span.end, j + 1);
  }
  return peak > 2 ** 998 ? 2 ** -26 : peak < 2 ** -900 ? 2 ** 512 : 1;
}

function fold(samples, origin, dst, channel, gain, { first, end }) {
  const n = samples.length;
  for (let j = first; j < end; j++) {
    const a = samples[(origin+j) % n], b = samples[(origin-j+n) % n];
    dst[2 * (j - first) + channel] = gain < 1 ? (a*gain + b*gain) * .5 : (a + b) * (.5*gain);
  }
}

// The product always covers the same rings for a given input, even if a
// previous edit needed a wider matrix. Views share the original WASM data.
function multiply(cv, work, { first, end }) {
  if (work.count === end - first) {
    cv.gemm(work.weights, work.input, 1, work.empty, 0, work.result);
    return;
  }
  const weights = work.weights.colRange(first - work.first, end - work.first);
  let input;
  try {
    input = work.input.rowRange(0, end - first);
    cv.gemm(weights, input, 1, work.empty, 0, work.result);
  } finally {
    input?.delete();
    weights.delete();
  }
}

// Matrix product in packaged OpenCV WASM. Each column is an independent
// real channel. The publication is a caller-owned, full-length diameter.
export function computeHankel(cv, input, output, inverse = false, order = 0) {
  const n = input.real.length;
  validateHankelLength(n, order);
  if (typeof cv?.gemm !== 'function') throw new Error('Hankel transform requires OpenCV matrix multiplication.');
  const origin = (input.zeroCentered ?? true) ? Math.floor(n / 2) : 0;
  // Omit only exact zeros outside the union of the two folded channels.
  // For an odd profile the zero at the center suffices for every bin.
  const span = { first: n, end: 0 };
  const gainR = foldedGain(input.real, origin, span);
  const gainI = foldedGain(input.imag, origin, span);
  if (!span.end) { span.first = 0; span.end = 1; }
  const work = workspace(cv, n, order, span.first, span.end);
  const columns = work.input.data64F;
  // Combine divisors before unscaling so a finite inverse cannot overflow
  // at the much larger forward scale.
  const divisor = hankelDivisor(n, inverse);
  fold(input.real, origin, columns, 0, gainR, span);
  fold(input.imag, origin, columns, 1, gainI, span);
  const divisorR = gainR * divisor;
  const divisorI = gainI * divisor;
  multiply(cv, work, span);
  const values = work.result.data64F;
  const turn = hankelQuarterTurns(order, inverse);
  const swap = turn & 1;
  const scaleR = (swap ? divisorI : divisorR) * (turn === 1 || turn === 2 ? -1 : 1);
  const scaleI = (swap ? divisorR : divisorI) * (turn > 1 ? -1 : 1);
  for (let i = 0; i < n; i++) {
    const k = Math.abs(i - origin);
    const offset = 2 * Math.min(k, n-k);
    const real = values[offset+swap], imag = values[offset+1-swap];
    output.real[i] = real === 0 ? 0 : real / scaleR;
    output.imag[i] = imag === 0 ? 0 : imag / scaleI;
  }
}
