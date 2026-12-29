import { binary64Units } from '../../math/binaryParts.js';

const unit = binary64Units(1);

// Both inspection views use the accepted real coefficients. Keep exact
// integer multiples of 2^-1074 for decisions at a common root or |z| = 1.
export function causalFilterSection(coefficients) {
  const { b0, b1, b2, a1, a2 } = coefficients ?? {};
  const values = [b0, b1, b2, a1, a2];
  if (!values.every(Number.isFinite)) {
    return { error: 'A completed Causal Filter section is needed for this view.' };
  }
  const [u, v, w, s, t] = values.map(binary64Units);
  // Strict Schur test on the entered denominator, even when a pole cancels.
  const inside = -unit < t && t < unit && unit + t > (s < 0n ? -s : s);
  const first = v * unit - u * s, second = w * unit - u * t;
  return { u, v, w, s, t, unit, inside, first, second };
}
