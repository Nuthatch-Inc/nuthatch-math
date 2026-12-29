import { complexPhase } from '../complexRepresentations.js';
import { logComplexMagnitude } from '../logComplexMagnitude.js';
import { CEPSTRUM_LOG_FLOOR } from './cepstrumDefinition.js';

const TAU = 2 * Math.PI;

// A single impulse has a constant spectrum after removing its delay.
// At half a period, either direction gives the same sampled phase ramp
// and choosing signs independently at each half-turn can invent an echo.
function impulseCepstrum(re, im, complex) {
  return {
    real: Math.max(logComplexMagnitude(re, im), CEPSTRUM_LOG_FLOOR),
    imag: complex ? complexPhase(re, im) : 0,
  };
}

// Locate at most two taps. Only exact zeros are outside the support.
export function cepstrumTaps(real, imag) {
  let first = -1, second = -1;
  for (let i = 0; i < real.length; i++) {
    if (real[i] === 0 && imag[i] === 0) continue;
    if (second >= 0 || !Number.isFinite(real[i]) || !Number.isFinite(imag[i])) return null;
    if (first < 0) first = i;
    else second = i;
  }
  return first < 0 ? null : { first, second };
}

export function writeImpulseCepstrum(real, imag, complex, output, origin, index) {
  const value = impulseCepstrum(real[index], imag[index], complex);
  output.real.fill(0);
  output.imag.fill(0);
  output.real[origin] = value.real;
  output.imag[origin] = value.imag;
}

// If |a| > |b| the spectrum, after removing the delay of a, is
// a(1 + (b/a) exp(−iθ)). The factor in parentheses stays in the
// right half-plane. Its phase is unambiguous even if the original
// ramp plus the echo crossed π in a single bin. Shift only FFT scratch.
export function alignCepstrumEcho({ first, second }, real, imag, width, originX = 0) {
  const left = Math.hypot(real[first], imag[first]);
  const right = Math.hypot(real[second], imag[second]);
  if (left === right) return false;
  const a = left > right ? first : second;
  const b = left > right ? second : first;
  if (a === originX) return true;

  const height = real.length / width;
  const x = (originX + b % width - a % width + width) % width;
  const y = (Math.floor(b / width) - Math.floor(a / width) + height) % height;
  const echo = y * width + x;
  for (const channel of [real, imag]) {
    const main = channel[a], other = channel[b];
    channel[a] = channel[b] = 0;
    channel[originX] = main;
    channel[echo] = other;
  }
  return true;
}

// For two nonzero samples a and b, a bin vanishes if b times its
// relative Fourier phase equals −a. Check the four exact quarter-turn
// rotations in integer grid units before the log amplifies FFT noise.
export function clearCepstrumNulls({ first: a, second: b }, real, imag, spectrum, width, offsetX = 0) {
  let quarter;
  if (real[a] === -real[b] && imag[a] === -imag[b]) quarter = 0;
  else if (real[a] === -imag[b] && imag[a] === real[b]) quarter = 1;
  else if (real[a] === real[b] && imag[a] === imag[b]) quarter = 2;
  else if (real[a] === imag[b] && imag[a] === -real[b]) quarter = 3;
  else return;

  const size = real.length, height = size / width;
  const dx = (b % width - a % width) * height;
  const dy = (Math.floor(b / width) - Math.floor(a / width)) * width;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if ((4 * ((x - offsetX) * dx + y * dy) - quarter * size) % (4 * size) === 0) {
      spectrum.real[y * width + x] = spectrum.imag[y * width + x] = 0;
    }
  }
}

// Nearest phase increment, preserving the sign of an exact half-turn.
export function wrappedPhaseIncrement(difference) {
  // Adding π first rounds the predecessor of π to a full turn.
  // Reduce only spans longer than one turn, then compare the remainder.
  const d = Math.abs(difference) <= TAU ? difference : difference % TAU;
  return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d;
}

/**
 * Unwrap in increasing DFT-bin order, x then y, and remove integer winding.
 * Mutates caller-owned phase scratch. Offsets identify DC in shifted storage.
 * yDirection is the row step for increasing physical frequency (+1 or -1).
 * The 1D path and the existing non-power-of-two OpenCV route share this rule.
 * 2D unwrapping is path dependent at phase residues; it is not a quality-guided
 * image unwrapping algorithm. No amplitude or zero-bin phase is inferred here.
 */
export function unwrapCepstrumPhase(phase, width, height = 1, offsetX = 0, offsetY = 0, yDirection = 1) {
  const index = (x, y) => {
    const col = x + offsetX;
    return ((offsetY + yDirection * y + height) % height) * width + (col < width ? col : col - width);
  };
  for (let y = 0; y < height; y++) {
    let previous = phase[index(0, y)], unwrapped = previous;
    for (let x = 1; x < width; x++) {
      const p = index(x, y), next = phase[p];
      unwrapped += wrappedPhaseIncrement(next - previous);
      phase[p] = unwrapped; previous = next;
    }
  }
  if (height > 1) {
    for (let x = 0; x < width; x++) {
      let previous = phase[index(x, 0)], unwrapped = previous;
      for (let y = 1; y < height; y++) {
        const p = index(x, y), next = phase[p];
        unwrapped += wrappedPhaseIncrement(next - previous);
        phase[p] = unwrapped; previous = next;
      }
    }
  }
  const origin = phase[index(0, 0)];
  const xSpan = phase[index(width - 1, 0)] - origin;
  const ySpan = phase[index(0, height - 1)] - origin;
  const windingX = Math.round((xSpan + wrappedPhaseIncrement(-xSpan)) / TAU);
  const windingY = Math.round((ySpan + wrappedPhaseIncrement(-ySpan)) / TAU);
  if (windingX === 0 && windingY === 0) return;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    phase[index(x, y)] -= TAU * (windingX * x / width + windingY * y / height);
  }
}
