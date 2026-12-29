import { binary64UnitDivider, binary64Units, squaredNormResidual } from '../math/binaryParts.js';
import { logComplexMagnitude } from './logComplexMagnitude.js';

// Scalar kernels shared by operations and already-buffered display preparation.
// Callers own traversal/storage; do not allocate operation buffers per sample.
export const complexMagnitude = Math.hypot;

// An omitted channel reconstructs positive zero. A mathematically real
// result may still need its imaginary samples to preserve the phase branch.
export function canOmitZeroSample(value) {
  return Object.is(value, 0);
}

// Real-only metadata masks nonzero backing values. Its zero samples can
// still specify the side of the negative real axis. Reuse the original
// plane when possible, and sanitize only mixed signed-zero/stale storage.
export function representedImaginaryPlane(isRealOnly, imag) {
  if (!imag || !isRealOnly) return imag ?? null;
  let hasNegativeZero = false;
  let hasMaskedValues = false;
  for (let i = 0; i < imag.length; i++) {
    const value = imag[i];
    if (canOmitZeroSample(value)) continue;
    if (value === 0) hasNegativeZero = true;
    else hasMaskedValues = true;
  }
  if (!hasNegativeZero) return null;
  if (!hasMaskedValues) return imag;
  const signedZeros = new Float32Array(imag.length);
  for (let i = 0; i < imag.length; i++) {
    if (Object.is(imag[i], -0)) signedZeros[i] = -0;
  }
  return signedZeros;
}

// Squaring independently can round each component by half a subnormal unit.
// Rescale the components so one unit of power is Number.MIN_VALUE. Only a
// sum within rounding error of a half-integer needs the exact binary64 pair.
const roundSquaredUnits = binary64UnitDivider(1n << 1074n);

function subnormalPower(real, imag) {
  if (Math.abs(real) === Math.abs(imag)) return (2 * real) * real;
  const x = real * 2 ** 537, y = imag * 2 ** 537;
  const xx = x * x, yy = y * y;
  const units = xx + yy;
  const nearest = Math.round(units);
  if (0.5 - Math.abs(units - nearest) > 2 * Number.EPSILON * units) {
    return nearest * Number.MIN_VALUE;
  }
  // Recover the fraction of a unit lost by the two squares and their sum.
  const delta = (units - nearest) + squaredNormResidual(x, y, xx, yy, units);
  const correction = Math.round(delta);
  if (0.5 - Math.abs(delta - correction) > 16 * Number.EPSILON ** 2 * units + 32 * Number.MIN_VALUE) {
    return (nearest + correction) * Number.MIN_VALUE;
  }
  // Two half-integer coordinates give an exact midpoint:
  // (n + ½)² = n(n + 1) + ¼, where n(n + 1) is even.
  const a = Math.floor(Math.abs(x)), b = Math.floor(Math.abs(y));
  if (Math.abs(x) - a === 0.5 && Math.abs(y) - b === 0.5) {
    return (a * (a + 1) + b * (b + 1)) * Number.MIN_VALUE;
  }
  const re = binary64Units(real), im = binary64Units(imag);
  return roundSquaredUnits(re * re + im * im);
}

export function complexSquaredMagnitude(real, imag) {
  const power = real * real + imag * imag;
  return power <= 2 ** -1022 && real !== 0 && imag !== 0 ? subnormalPower(real, imag) : power;
}

export function complexPhase(real, imag) {
  // Argument at zero is undefined mathematically; Chirplet displays zero,
  // including all signed-zero combinations.
  return real === 0 && imag === 0 ? 0 : Math.atan2(imag, real);
}

// The authored amplitude can be negative. Preserve the sign of zero in
// the phase too, since it decides the side of the negative real axis.
export function fillRealImag(amplitude, phase, real, imag) {
  for (let i = 0; i < real.length;) {
    const angle = phase[i];
    const cosine = Math.cos(angle), sine = Math.sin(angle);
    do {
      real[i] = amplitude[i] * cosine;
      imag[i] = amplitude[i] * sine;
      i++;
    } while (i < real.length && Object.is(phase[i], angle));
  }
}

// Both channels describe the published complex samples. The caller owns
// four separate, equal-length buffers, including writable mag and phase.
export function fillMagnitudePhase({ real, imag, mag, phase }) {
  for (let i = 0; i < real.length; i++) {
    const x = real[i], y = imag[i];
    if (y === 0 || x === 0) {
      // Read the signed components for every axis sample. For example,
      // (-1, +0) and (-1, -0) have opposite principal arguments.
      mag[i] = Math.abs(y === 0 ? x : y);
      phase[i] = complexPhase(x, y);
      continue;
    }
    const magnitude = complexMagnitude(x, y);
    const angle = complexPhase(x, y);
    mag[i] = magnitude;
    phase[i] = angle;
    // Long flat sections have identical values in both channels.
    while (i + 1 < real.length && real[i + 1] === x && imag[i + 1] === y) {
      i++;
      mag[i] = magnitude;
      phase[i] = angle;
    }
  }
}

// Plain-array API used by both signal editors.
export function computeMagPhase(real, imag) {
  const mag = new Array(real.length), phase = new Array(real.length);
  fillMagnitudePhase({ real, imag, mag, phase });
  return { mag, phase };
}

export function complexMagnitudeValue(real, imag, squared = false, logarithm = false) {
  if (logarithm) return (squared ? 2 : 1) * logComplexMagnitude(real, imag);
  return squared ? complexSquaredMagnitude(real, imag) : complexMagnitude(real, imag);
}

/** logReferenceDb = 20 log10(reference), prepared once per frame/operation. */
export function complexAmplitudeDecibels(real, imag, logReferenceDb = 0, floor = -120) {
  return Math.max((20 / Math.LN10) * logComplexMagnitude(real, imag) - logReferenceDb, floor);
}
