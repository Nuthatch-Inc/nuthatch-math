import { computeFFT1D, createFFT1DWorkspace, isWASMFFTAvailable, NORMALIZE_ROOT_N } from './FFT1D.js';
import { complexMagnitude } from './complexRepresentations.js';
import { sinusoidParameters, writeSinusoid } from './generators/sinusoidParameters.js';
import { TimesOp } from './operations/binary/TimesOp.js';
import { binary64UnitDivider, binary64Units } from '../math/binaryParts.js';

const decimal = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

export function parseProbeFrequency(text) {
  const parts = text.split('/').map(part => part.trim());
  const [numerator, denominator = 1] = parts.map(Number);
  const frequency = numerator / denominator;
  if (parts.length > 2 || !parts.every(part => decimal.test(part) && Number.isFinite(Number(part))) ||
      !Number.isFinite(frequency) || (frequency === 0 && /[1-9]/.test(parts[0].split(/[eE]/)[0]))) {
    throw new RangeError('Enter a decimal or fraction such as 0.125 or 7.25/64.');
  }
  return frequency;
}

export function probeCoefficient(frame, slot) {
  const real = frame.real[slot], imag = frame.imag[slot];
  const magnitude = complexMagnitude(real, imag);
  if (!Number.isFinite(magnitude)) throw new RangeError('This coefficient exceeds the numerical range.');
  return { real, imag, magnitude };
}

// The FFT frame and source must belong to the same committed revision.
// Both use x[m] = m − origin, with origin zero or floor(N/2). On this integer
// grid, a frequency offset δ becomes a carrier exp(−2πi δ x[m]) before the
// ordinary symmetric FFT. Reading its bin k gives the coefficient at k/N + δ.
function locate(frequency, source, frame) {
  const n = frame.x.length;
  if (!Number.isFinite(frequency) || !n || source?.zeroCentered !== frame.zeroCentered ||
      [source?.real, source?.imag, frame.real, frame.imag].some(channel => channel?.length !== n)) {
    throw new RangeError('Wait for a matching signal and FFT.');
  }
  const f = frequency % 1;
  const k = Math.round(f * n);
  const origin = frame.zeroCentered ? Math.floor(n / 2) : 0;
  const slot = (k + origin + n) % n;
  const delta = f - k / n;
  const bin = frame.x[slot];
  const nearest = probeCoefficient(frame, slot);
  const signedFrequency = f >= 0.5 ? f - 1 : f < -0.5 ? f + 1 : f;
  const result = { frequency, signedFrequency, bin, nearest };
  if (delta === 0 || n === 1) result.probe = nearest;
  return { result, delta, slot };
}

export function prepareFrequencyProbe(frequency, source, frame) {
  const { result, delta, slot } = locate(frequency, source, frame);
  if (result.probe) return { result };
  const width = -1 / delta;
  if (!Number.isFinite(width)) throw new RangeError('The frequency offset is too small to resolve.');
  const { real, imag } = source;
  const { x, zeroCentered } = frame;
  return { result, transform: { real, imag, x, zeroCentered, slot, width } };
}

// The carrier depends on the offset from a bin, not the bin number.
export function computeProbeSpectrum({ real, imag, x, zeroCentered, width }, workspace) {
  if (!isWASMFFTAvailable()) throw new Error('The FFT engine is unavailable for between-bin readings. Try again.');
  const work = workspace ?? createFFT1DWorkspace(x.length);
  // Reuse private FFT staging arrays after multiplication. Neither published
  // frame is modified or retained by this single reading.
  const carrier = { real: work.realIn, imag: work.imagIn };
  writeSinusoid(x, sinusoidParameters({ width }), carrier.real, carrier.imag);
  new TimesOp().executeInto({ real, imag }, carrier, work);
  return computeFFT1D(work.real, work.imag, zeroCentered, false, NORMALIZE_ROOT_N, work);
}

export function computeProbeCoefficient(transform, workspace) {
  return probeCoefficient(computeProbeSpectrum(transform, workspace), transform.slot);
}

export const MAX_PROBE_POINTS = 129;

export function probeGridLength(n, { start, stop, count }) {
  if (!Number.isFinite(start) || !Number.isFinite(stop) || !(stop > start)) {
    throw new RangeError('Enter a start frequency below the end frequency.');
  }
  if (stop - start > 1) throw new RangeError('Choose a range up to one cycle/sample wide.');
  if (!Number.isInteger(count) || count < 2 || count > MAX_PROBE_POINTS) {
    throw new RangeError(`Choose 2 to ${MAX_PROBE_POINTS} points.`);
  }
  // Keep the padded convolution within the 1D expanded FFT workspace cap.
  if (n > 2 ** 19) throw new RangeError('Use at most 524,288 samples for a frequency range.');
  return 2 ** Math.ceil(Math.log2(n + count - 1));
}

export function prepareProbeGrid(range, source, frame) {
  const length = probeGridLength(frame.x.length, range);
  const { start, stop, count } = range;
  // Evaluate each affine coordinate from the two endpoints. Repeated
  // floating additions can drift off a bin or miss the far endpoint.
  const a = binary64Units(start), b = binary64Units(stop);
  const divide = binary64UnitDivider(count - 1);
  const points = [];
  for (let j = 0; j < count; j++) {
    const frequency = divide(BigInt(count - 1 - j) * a + BigInt(j) * b);
    if (j && frequency <= points[j - 1].frequency) throw new RangeError('Widen the range or use fewer points.');
    points.push(locate(frequency, source, frame).result);
  }
  return { length, points };
}
