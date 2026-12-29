import { isWASMFFTAvailable } from './FFT1D.js';
import { createChirpCarrier } from './generators/chirpCarrier.js';
import { binaryParts, reducedPhase } from './generators/chirpPhase.js';
import { ConvolveOp } from './operations/binary/ConvolveOp.js';
import { TimesOp } from './operations/binary/TimesOp.js';
import { probeGridLength } from './frequencyProbe.js';

const planes = n => ({ real: new Float64Array(n), imag: new Float64Array(n) });
const head = ({ real, imag }, n) => ({ real: real.subarray(0, n), imag: imag.subarray(0, n) });

// exp(iπ(Q x² + L x)/D). Advance by exact first and second differences
// modulo 2π. Evaluating a rounded step times x² would lose
// phase on long records, even when the requested frequencies are close.
function carrier(target, first, size, Q, L, D, amplitude = 1, offset = 0) {
  const period = 2n * D, x = BigInt(first);
  let phase = ((Q * x + L) * x) % period;
  let delta = (Q * (2n * x + 1n) + L) % period;
  const second = 2n * Q % period;
  const wave = createChirpCarrier(0, amplitude);
  for (let k = 0; k < size; k++) {
    const point = wave(reducedPhase(phase, D, period));
    target.real[offset] = point.real;
    target.imag[offset] = point.imag;
    if (++offset === target.real.length) offset = 0;
    phase = (phase + delta) % period;
    delta = (delta + second) % period;
  }
  return target;
}

// Unit-circle chirp-Z transform, f[k] = start + d k, including both ends.
// -2 f[k] x = -2 start x - d x² + d (k - x)² - d k² in half-turns.
// One raw, zero-padded circular convolution covers every required lag.
export function computeProbeGrid({ real, imag, zeroCentered, range }) {
  if (!isWASMFFTAvailable()) throw new Error('The FFT engine is unavailable for this range. Try again.');
  const n = real.length, length = probeGridLength(n, range);
  const { start, stop, count } = range;
  const origin = zeroCentered ? Math.floor(n / 2) : 0;
  const a = binaryParts(start), b = binaryParts(stop);
  const shift = Math.min(0, a.shift, b.shift);
  const left = a.coefficient << BigInt(a.shift - shift);
  const right = b.coefficient << BigInt(b.shift - shift);
  const steps = BigInt(count - 1);
  // A common denominator gives Q/D = d and L/D = 2 start exactly.
  const D = steps << BigInt(-shift);
  const Q = right - left, L = 2n * left * steps;

  const times = new TimesOp();
  const input = { ...planes(length), zeroCentered: false };
  const weights = carrier(planes(n), -origin, n, -Q, -L, D, 1 / Math.sqrt(n));
  times.executeInto({ real, imag }, weights, head(input, n));
  // The padded signal starts at index 0. Shift kernel coordinates by
  // origin so lag k - m addresses k - x where x = m - origin.
  const kernel = carrier(planes(length), origin + 1 - n, n + count - 1, Q, 0n, D, 1, (length + 1 - n) % length);
  const sum = new ConvolveOp({ normalize: 'none' }).execute(input, kernel);
  const output = times.execute(head(sum, count), carrier(planes(count), 0, count, -Q, 0n, D));
  return { real: output.real, imag: output.imag };
}
