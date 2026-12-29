import { divideBinary64Units } from '../../math/binaryParts.js';
import { causalFilterSection } from './causalFilterSection.js';

function ratio(n, d) {
  if (!n) return 0;
  const result = divideBinary64Units((d < 0n ? -n : n) << 1074n, d < 0n ? -d : d);
  // A root outside the representable range must not masquerade as z = 0.
  return result === 0 ? null : result;
}

// Integer square root with 64 fractional guard bits. The discriminant can
// exceed the double range, or differ from zero by a single binary unit.
function sqrtFixed(n) {
  const scaled = n << 128n;
  let r = 1n << BigInt(Math.ceil(scaled.toString(2).length / 2));
  for (;;) {
    const next = (r + scaled / r) >> 1n;
    if (next >= r) return r;
    r = next;
  }
}

const realRoot = (real, multiplicity = 1) => ({ real, imag: 0, multiplicity });

function roots(a, b, c) {
  if (!a) return b ? [realRoot(ratio(-c, b))] : [];
  const delta = b*b - 4n*a*c;
  if (!delta) return [realRoot(ratio(-b, 2n*a), 2)];
  if (delta < 0n) {
    const real = ratio(-b, 2n*a);
    const imag = ratio(sqrtFixed(-delta), (a < 0n ? -a : a) << 65n);
    return [{ real, imag, multiplicity: 1 }, { real, imag: -imag, multiplicity: 1 }];
  }
  // Add like signs to find the larger root, then use the product c/a.
  const radical = sqrtFixed(delta);
  const q = (b < 0n ? radical : -radical) - (b << 64n);
  return [realRoot(ratio(q, a << 65n)), realRoot(ratio(c << 65n, q))];
}

// H(z) = (b0 z² + b1 z + b2) / (z² + a1 z + a2). A missing leading
// numerator term contributes one zero at infinity per sample of input delay.
export function causalFilterRoots(coefficients) {
  const section = causalFilterSection(coefficients);
  if (section.error) return section;
  const { u, v, w, s, t, unit, inside, first, second } = section;
  const result = { poles: [], zeros: [], canceled: [], denominatorInside: inside };
  if (!u && !v && !w) return { ...result, constant: 0 };
  result.delay = u ? 0 : v ? 1 : 2;
  // Multiply both sides only by the highest power actually needed. This
  // removes shared origin padding without losing a genuine delay pole or FIR.
  const order = t || w ? 2 : s || v ? 1 : 0;
  const finite = (a, b, c) => order === 2 ? roots(a, b, c) : order === 1 ? roots(0n, a, b) : [];
  if (!first && !second) {
    result.constant = coefficients.b0;
    result.canceled = finite(unit, s, t);
  } else if (first && second && unit*second*second - s*first*second + t*first*first === 0n) {
    // Eliminate z². The only possible common root is -second/first.
    // Verify it exactly in the denominator before reducing either side.
    result.canceled = [realRoot(ratio(-second, first))];
    result.poles = [realRoot(ratio(-t*first, unit*second))];
    if (u) result.zeros = [realRoot(ratio(-w*first, u*second))];
  } else {
    result.poles = finite(unit, s, t);
    result.zeros = finite(u, v, w);
  }
  for (const point of [...result.poles, ...result.zeros, ...result.canceled]) {
    if (!Number.isFinite(point.real) || !Number.isFinite(point.imag)) {
      return { error: 'A root coordinate is outside the numerical range of this plot.' };
    }
  }
  return result;
}
