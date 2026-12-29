import { causalFilterSection } from './causalFilterSection.js';

// Unit sample interval, s = (1 - z⁻¹) / ((1 + z⁻¹) tan(π fc)).
// The analog denominator is 1 + √2 s + s². Select numerator 1 or s².
// Reflect the upper half of the band so tan stays in [0, 1].
export function butterworthSection(kind, cutoff) {
  if (kind !== 'lowpass' && kind !== 'highpass') throw new RangeError('Choose a lowpass or highpass filter.');
  if (!Number.isFinite(cutoff) || cutoff <= 0 || cutoff >= .5) {
    throw new RangeError('Enter a cutoff above 0 and below 0.5 cycles/sample.');
  }
  const high = cutoff > .25;
  const distance = high ? .5 - cutoff : cutoff;
  const k = distance === .25 ? 1 : Math.tan(Math.PI * distance);
  const denominator = 1 + k * (Math.SQRT2 + k);
  const linear = 2 * (1 - k) * (1 + k) / denominator;
  const a1 = high || linear === 0 ? linear : -linear;

  // Pin a2 to the denominator at the nearer endpoint. Directly rounding
  // two nearly cancelling coefficients can put a pole on the unit circle.
  const target = 4 * k * k / denominator;
  const a2 = target - (1 - linear);
  const near = (1 - linear) + a2;
  const lowpass = kind === 'lowpass';
  // Normalize at the passband endpoint of the stored denominator.
  const b0 = ((1 + (lowpass ? a1 : -a1)) + a2) / 4;
  const section = { b0, b1: (lowpass ? 2 : -2) * b0, b2: b0, a1, a2 };
  // Require a strict Schur margin and one part per million accuracy in
  // that small endpoint denominator. Never clamp to a different cutoff.
  if (!causalFilterSection(section).inside || Math.abs(near - target) > 1e-6 * target) {
    throw new RangeError('Move the cutoff farther from 0 or 0.5 for a reliable second-order section.');
  }
  return section;
}
