// The editor offers positive periods. Signed nonzero model scales retain their
// mathematical meaning (reversed phase progression); the period is |width|.
export function sinusoidParameters(params = {}) {
  const result = {
    amplitude: params.amplitude ?? 1,
    center: params.center ?? 0,
    width: params.width ?? 32,
    phase: params.phase ?? 0,
  };
  if (!Object.values(result).every(Number.isFinite) || result.width === 0) {
    throw new RangeError('Sinusoid parameters must be finite numbers, with nonzero period scale.');
  }
  return result;
}

export function sinusoidParameterMetadata() {
  return [
    { name: 'amplitude', label: 'A_0', type: 'number', default: 1, min: -1000, max: 1000, step: 0.1, unit: '' },
    { name: 'center', label: 'x_0', type: 'number', default: 0, min: -1000, max: 1000, step: 1, unit: '' },
    { name: 'width', displayName: 'Period', label: 'X_0', type: 'number', default: 32, min: 0.1, max: 1000,
      step: 1, unit: '' },
    { name: 'phase', label: '\\phi_0', type: 'number', default: 0, min: -2 * Math.PI, max: 2 * Math.PI,
      step: Math.PI / 180, unit: '°' },
  ];
}

const quarterTurn = Math.PI / 2;
const fullTurn = 2 * Math.PI;
const axisCosines = [1, 0, -1, 0];
const axisSines = [0, 1, 0, -1];

// Editor radian offsets use the stored multiples of π/2. For arbitrary larger
// radians, let native trigonometry reduce the argument before finding its quadrant.
export function sinusoidPhaseOffset(phase) {
  if (Math.abs(phase) <= fullTurn) {
    const nearest = Math.round(phase / quarterTurn);
    return { quadrant: nearest & 3, residual: phase - nearest * quarterTurn };
  }
  const sine = Math.sin(phase), cosine = Math.cos(phase);
  if (Math.abs(cosine) >= Math.abs(sine)) {
    return { quadrant: cosine < 0 ? 2 : 0, residual: Math.atan(sine / cosine) };
  }
  return { quadrant: sine < 0 ? 3 : 1, residual: -Math.atan(cosine / sine) };
}

// Folding into a half-period makes the nearest quarter a multiplier of 0, ±1
// or ±2. Multiplying by 3 could round a neighbouring point onto a false node.
export function foldedRemainder(x, period) {
  const r = x % period;
  if (r > period / 2) return r - period;
  if (r < -period / 2) return r + period;
  return r;
}

export function sinusoidOrigin({ center, width, phase }, scale = 1) {
  // x-center can lose the center at large x, so reduce it independently.
  const quarter = (width * scale) / 4;
  const remainder = foldedRemainder(center, Math.abs(width)) * scale;
  const nearest = Math.round(remainder / quarter);
  const { quadrant, residual } = sinusoidPhaseOffset(phase);
  return { quadrant: (quadrant - nearest) & 3, residual, centerOffset: remainder - nearest * quarter };
}

function radiansForOffset(offset, signedPeriod) {
  return Math.abs(offset) < 1 ? offset * fullTurn / signedPeriod : offset / signedPeriod * fullTurn;
}

function negativePhase(x, center, width, phase) {
  return (x - center) / width < -phase / fullTurn;
}

// On a consecutive integer grid an integral period repeats exactly.
// At a half-period the two tied remainders have quarter indices +2 and
// -2 with the same zero residual. Only the sign of a sine zero can differ.
function cycleBoundary(indices, { center, width, phase }, real, imag) {
  const n = indices.length;
  // A split can require two separately evaluated cycles. Reserve this
  // scan for grids long enough to save at least one complete cycle.
  if (n < 64 || !Number.isInteger(width) || width === 0 || 3 * Math.abs(width) > n) return 0;
  // The array-model Fourier basis uses its coordinate array as a destination.
  // Leave in-place and non-typed callers on the point-by-point path.
  if ((real && (!ArrayBuffer.isView(real) || !(real.length >= n) || real.buffer === indices.buffer)) ||
      (imag && (!ArrayBuffer.isView(imag) || !(imag.length >= n) || imag.buffer === indices.buffer)) ||
      (real && imag && real.buffer === imag.buffer)) return 0;
  const first = indices[0], last = indices[n - 1];
  if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || Math.abs(last - first) !== n - 1) return 0;
  const step = last > first ? 1 : -1;
  for (let i = 1; i < n - 1; i++) if (indices[i] !== first + i * step) return 0;
  if (!imag) return n;

  // Locate the change using the same comparison as the scalar samples.
  // Solving for the coordinate first could change a rounded tie.
  const side = negativePhase(first, center, width, phase);
  if (side === negativePhase(last, center, width, phase)) return n;
  let lo = 1, hi = n - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (negativePhase(indices[mid], center, width, phase) === side) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function writeSinusoid(indices, params, real, imag) {
  const n = indices.length;
  const split = cycleBoundary(indices, params, real, imag);
  if (!split) return writeSamples(indices, params, real, imag, 0, n);
  const period = Math.abs(params.width);
  for (let start = 0; start < n; ) {
    const end = start === 0 ? split : n;
    writeSamples(indices, params, real, imag, start, Math.min(start + period, end));
    for (let size = period; start + size < end; size *= 2) {
      const stop = start + Math.min(size, end - start - size);
      real?.copyWithin(start + size, start, stop);
      imag?.copyWithin(start + size, start, stop);
    }
    start = end;
  }
}

function writeSamples(indices, params, real, imag, start, end) {
  const { amplitude, center, width, phase } = params;
  const period = Math.abs(width);
  // Scale subnormal periods so their half- and quarter-periods are representable.
  const scale = period < 2 ** -1020 ? 2 ** 600 : 1;
  const signedPeriod = width * scale, quarter = signedPeriod / 4;
  const { quadrant, residual, centerOffset } = sinusoidOrigin(params, scale);
  const centerAngle = radiansForOffset(centerOffset, signedPeriod);
  // Only compare sizes in coordinate units; retain the original radian phase for evaluation.
  const phaseDistance = Math.abs((signedPeriod / fullTurn) * residual);
  const centerDistance = Math.abs(centerOffset);
  const centerIsSmaller = centerDistance !== 0 && centerDistance < phaseDistance;
  const smallestDistance = Math.min(centerDistance, phaseDistance);
  for (let i = start; i < end; i++) {
    const x = indices[i];
    const remainder = foldedRemainder(x, period) * scale;
    const xQuarter = Math.round(remainder / quarter);
    const xOffset = remainder - xQuarter * quarter;
    let spatial, last = 0;
    // Add the smallest of the two coordinate offsets and the radian phase
    // last. A tiny center shift (or sample offset) must survive cancellation
    // of a larger spatial term by the phase at a quadrant boundary.
    if (centerIsSmaller && centerDistance <= Math.abs(xOffset)) {
      spatial = radiansForOffset(xOffset, signedPeriod);
      last = -centerAngle;
    } else if (Math.abs(xOffset) < smallestDistance) {
      spatial = -centerAngle;
      last = radiansForOffset(xOffset, signedPeriod);
    } else {
      spatial = radiansForOffset(xOffset - centerOffset, signedPeriod);
    }
    let q = xQuarter + quadrant;
    let angle = spatial + residual;
    if (Math.abs(angle) > quarterTurn / 2) {
      const turn = Math.sign(angle);
      angle = (spatial - turn * quarterTurn) + residual;
      q += turn;
    }
    angle += last;
    if (angle === 0) {
      const axis = q & 3;
      if (real) real[i] = amplitude * axisCosines[axis];
      if (imag) {
        let value = axisSines[axis];
        // atan2 distinguishes exp(+iπ) from exp(-iπ).
        if (value === 0 && negativePhase(x, center, width, phase)) value = -0;
        imag[i] = amplitude * value;
      }
      continue;
    }
    const odd = q & 1;
    const signedAmplitude = (q & 2) ? -amplitude : amplitude;
    const sine = (odd ? real : imag) ? Math.sin(angle) : 0;
    const cosine = (odd ? imag : real) ? Math.cos(angle) : 0;
    if (real) real[i] = signedAmplitude * (odd ? -sine : cosine);
    if (imag) imag[i] = signedAmplitude * (odd ? cosine : sine);
  }
}
