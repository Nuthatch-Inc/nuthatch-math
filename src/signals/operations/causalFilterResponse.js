import { binary64UnitDivider, scaleByPowerOfTwo } from '../../math/binaryParts.js';
import { complexMagnitude, complexPhase } from '../complexRepresentations.js';
import { causalFilterSection } from './causalFilterSection.js';

// Evaluate one accepted real section at q = exp(-2πif). The response
// belongs to its coefficients, independently of the input record and FFT.
const tau = 2 * Math.PI;
const intervals = 1024;
const abs = n => n < 0n ? -n : n;

// All coefficients have the same binary unit. Normalize each polynomial
// once. Even at a repeated pole, form the cancellation-prone DC, Nyquist
// and derivative coefficients exactly before rounding to a double.
function normalize(span, bits) {
  const shift = span.toString(2).length - 1 - 1074;
  const divide = binary64UnitDivider(1n << BigInt(Math.max(0, shift)));
  const lift = BigInt(Math.max(0, -shift));
  return { exponent: shift + 1074 - bits, scaled: n => divide(n << lift) };
}

function polynomial(left, middle, right, bits = 1074) {
  const even = left + right, odd = left - right;
  const dc = middle + even, nyquist = middle - even;
  const { scaled, exponent } = normalize(abs(left) + abs(middle) + abs(right), bits);
  // After cancellation the residual at a cardinal frequency may be too
  // small to represent in the scale of the original taps.
  function axis(x, y) {
    const scale = normalize(abs(x) + abs(y), bits);
    return { exponent: scale.exponent, x: scale.scaled(x), y: scale.scaled(y) };
  }
  return { exponent, even: scaled(even), odd: scaled(odd), middle: scaled(middle),
    dc: scaled(dc), nyquist: scaled(nyquist),
    first: axis(dc, 0n), quarter: axis(middle, odd), last: axis(nyquist, 0n) };
}

// P(q)/q = p1 + (p0+p2) cos ω + i (p0-p2) sin ω.
// Near either endpoint use 1 - |cos ω| = sin² ω / (1 + |cos ω|).
function evaluate(poly, cos, sin, delta) {
  if (!sin) return cos > 0 ? poly.first : poly.last;
  if (!cos) return poly.quarter;
  poly.x = cos > .5 ? poly.dc - poly.even * delta : cos < -.5 ? poly.nyquist + poly.even * delta
    : poly.middle + poly.even * cos;
  poly.y = poly.odd * sin;
  return poly;
}

const frequency = Object.freeze(Array.from({ length: intervals + 1 }, (_, i) => i / (2 * intervals)));

// |P|² is quadratic in cos ω. Include its interior minimum to retain
// narrow resonances and notches between regular samples. Dividing before
// adding avoids overflow for extreme taps of like sign.
function minimum(p0, p1, p2) {
  if (!p0 || !p2 || Math.sign(p0) !== Math.sign(p2)) return;
  const cos = -.25 * (p1 / p0 + p1 / p2);
  if (Math.abs(cos) >= 1) return;
  return Math.acos(cos) / tau;
}

function sectionGrid(b0, b1, b2, a1, a2) {
  const dip = minimum(b0, b1, b2), peak = minimum(1, a1, a2);
  if (dip == null && peak == null) return { x: frequency };
  const x = frequency.slice();
  for (const f of [dip, peak]) {
    if (f != null && !x.includes(f)) x.splice(x.findIndex(value => value > f), 0, f);
  }
  // Only equal outer taps with |b1| < 2|b0| give an interior conjugate
  // zero pair. Keep its analytic location even when its rounded frequency
  // coincides with a regular probe. The regular sample retains its residual.
  const notch = b0 === b2 ? dip : undefined;
  return { x, notch, insertedNull: notch != null && !Number.isInteger(notch * 2 * intervals) };
}

export function causalFilterResponse(coefficients) {
  const section = causalFilterSection(coefficients);
  if (section.error) return section;
  if (!section.inside) {
    return { error: 'Response requires both denominator roots inside the unit circle. Check the feedback coefficients.' };
  }
  const { u, v, w, s, t, unit, first, second } = section;
  const { b0, b1, b2, a1, a2 } = coefficients;
  const { x, notch, insertedNull } = sectionGrid(b0, b1, b2, a1, a2);
  const gain = new Float64Array(x.length);
  const phase = new Float64Array(x.length);
  const delay = new Float64Array(x.length);
  const wraps = [];
  const curve = { frequency: x, gain, phase, delay, wraps, notch };
  if (!first && !second) {
    // Exact proportional sections have no residual phase ripple.
    gain.fill(Math.abs(b0));
    phase.fill(b0 === 0 ? NaN : complexPhase(b0, 0));
    if (!b0) delay.fill(NaN);
    return curve;
  }
  const numerator = polynomial(u, v, w);
  const denominator = polynomial(unit, s, t);
  // τ = Re(qB′/B − qA′/A). Combine the fractions first. The exact
  // cross-products avoid subtracting two nearly equal, large delays.
  const derivative = polynomial(first, 2n * second, w * s - v * t, 2148);
  for (let i = 0; i < x.length; i++) {
    const f = x[i];
    const angle = tau * Math.min(f, .5 - f);
    const cos = angle > Math.PI / 4 ? Math.sin(tau * (.25 - f)) : (f < .25 ? 1 : -1) * Math.cos(angle);
    const sin = Math.sin(angle);
    const delta = sin * sin / (1 + Math.abs(cos));
    const A = evaluate(denominator, cos, sin, delta);
    const B = evaluate(numerator, cos, sin, delta);
    const a = complexMagnitude(A.x, A.y), b = complexMagnitude(B.x, B.y);
    if ((insertedNull && f === notch) || b === 0) {
      gain[i] = 0;
      phase[i] = delay[i] = NaN;
      continue;
    }
    gain[i] = scaleByPowerOfTwo(b / a, B.exponent - A.exponent);
    const re = B.x * A.x + B.y * A.y, im = B.y * A.x - B.x * A.y;
    phase[i] = complexPhase(re, im || (re < 0 && phase[i - 1] < 0 ? -0 : 0));
    if (Math.abs(phase[i] - phase[i - 1]) > Math.PI) wraps.push(i);
    const D = evaluate(derivative, cos, sin, delta);
    const productR = A.x * B.x - A.y * B.y, productI = A.y * B.x + A.x * B.y;
    const norm = a * b;
    const projection = D.x * (productR / norm) + D.y * (productI / norm);
    delay[i] = scaleByPowerOfTwo(projection / norm, D.exponent - B.exponent - A.exponent);
  }
  return curve;
}
