import { causalFilterSection } from './causalFilterSection.js';

function invalid(field, message) {
  return Object.assign(new RangeError(message), { field });
}

// Divide both polynomials on the unit circle by 2g exp(-iω).
// H = (cos ω − cos ω₀) / (cos ω − cos ω₀ + i k sin ω).
// The two half-power crossings differ by 2 atan(k) radians. The null
// need not be the midpoint between those crossings.
export function notchSection(center, bandwidth) {
  if (!Number.isFinite(center) || center <= 0 || center >= .5) {
    throw invalid('center', 'Enter a center above 0 and below 0.5 cycles/sample.');
  }
  if (!Number.isFinite(bandwidth) || bandwidth <= 0 || bandwidth >= .5) {
    throw invalid('bandwidth', 'Enter a bandwidth above 0 and below 0.5 cycles/sample.');
  }
  // k = tan(π bandwidth), g = 1 / (1 + k). Reflect wide bands to
  // avoid the tangent singularity. Recover g from the stored a2 so
  // 2g = 1 + a2 exactly, preserving unity at both DC and Nyquist.
  const wide = bandwidth > .25;
  const t = bandwidth === .25 ? 1 : Math.tan(Math.PI * (wide ? .5 - bandwidth : bandwidth));
  const a2 = 2 * (wide ? t : 1) / (1 + t) - 1;
  const g = (1 + a2) / 2;
  const ratio = wide ? (1 + a2) / (1 - a2) : (1 - a2) / (1 + a2);
  if (Math.abs(a2) >= 1 || Math.abs(ratio - t) > 1e-6 * t) {
    throw invalid('bandwidth', 'Move the bandwidth farther from 0 or 0.5 for a reliable notch.');
  }
  const d = Math.min(center, .5 - center);
  const endpoint = 4 * g * Math.sin(Math.PI * d) ** 2;
  const linear = d <= .125 ? 2 * g - endpoint : 2 * g * Math.sin(2 * Math.PI * (.25 - d));
  const a1 = center < .25 ? -linear : linear;
  const section = { b0: g, b1: a1, b2: g, a1, a2 };
  // Guard against an endpoint cancellation or a center error large
  // enough to matter compared with the width. The second test bounds
  // one ulp at 2g relative to the denominator's imaginary part.
  if (!causalFilterSection(section).inside || Math.abs(2 * g - linear - endpoint) > 1e-6 * endpoint) {
    throw invalid('center', 'Move the center farther from 0 or 0.5 for a reliable notch.');
  }
  if (2 * g * Number.EPSILON > 1e-6 * (1 - a2) * Math.sin(2 * Math.PI * d)) {
    throw new RangeError('Widen the bandwidth or move the center farther from 0 or 0.5.');
  }
  return section;
}
