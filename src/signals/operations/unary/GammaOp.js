import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { gammaEquation } from '../commonScalarDefinition.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

// Maclaurin coefficients of 1/Γ(1+r), NIST DLMF §5.7(i).
// https://dlmf.nist.gov/5.7  Computed at 65 decimal digits with
// n a[n] = EulerConstant a[n−1] + Σ(k=2..n) (−1)^(k+1) ζ(k) a[n−k].
// Reducing to |r| ≤ 1/2 keeps this polynomial well conditioned.
const reciprocalGamma = [
  1, 0.5772156649015329, -0.6558780715202539, -0.04200263503409524,
  0.16653861138229148, -0.04219773455554433, -0.009621971527876973,
  0.0072189432466631, -0.0011651675918590652, -0.00021524167411495098,
  0.0001280502823881162, -2.013485478078824e-5, -1.2504934821426706e-6,
  1.133027231981696e-6, -2.056338416977607e-7, 6.116095104481416e-9,
  5.002007644469223e-9, -1.18127457048702e-9, 1.0434267116911005e-10,
  7.782263439905071e-12,
];

export function realGamma(x) {
  if (!Number.isFinite(x) || (x <= 0 && Number.isInteger(x))) return NaN;
  if (x >= 172) return Infinity; // 171! exceeds binary64.
  // Reflection gives |Γ(x)| = π / (|sin πx| Γ(1−x)). Here even the
  // closest noninteger double is ≥ 2^-45 from a pole, and 200! > 10^374.
  if (x < -200) return Math.floor(x) % 2 === 0 ? 0 : -0;

  const n = Math.round(x);
  const r = x - n; // exact signed distance to the nearest integer
  let p = reciprocalGamma.at(-1);
  for (let k = reciprocalGamma.length - 2; k >= 0; k--) p = p * r + reciprocalGamma[k];
  let g = 1 / p;
  if (n > 0) {
    for (let k = 1; k < n; k++) g *= k + r;
    return g;
  }
  // Divide by the tiny signed residual first, avoiding sin(πx) near a
  // pole. Delay rounding to subnormal precision until the final division.
  const scale = n < -160 ? 2 ** 512 : 1;
  g *= scale;
  for (let k = 0; k >= n; k--) g /= k + r;
  return g / scale;
}

// For |r| ≤ 1/2, differentiate the same reciprocal-gamma polynomial.
// ψ(1+r) = −p′(r)/p(r). This avoids differencing two Gamma samples.
export function digammaNearOne(r) {
  let p = reciprocalGamma.at(-1), derivative = 0;
  for (let k = reciprocalGamma.length - 2; k >= 0; k--) {
    derivative = derivative * r + p;
    p = p * r + reciprocalGamma[k];
  }
  return -derivative / p;
}

export class GammaOp extends UnaryOperation {
  static scalar = realGamma;
  static equation = gammaEquation;

  execute(input) {
    const n = input.real.length;
    return this.executeInto(input, { real: new Float64Array(n), imag: new Float64Array(n) });
  }

  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    const { scalar, equation } = this.constructor;
    for (let k = 0; k < input.real.length; k++) output.real[k] = scalar(input.real[k]);
    output.imag.fill(0);
    copySampleGrid(input, output);
    output.isRealOnly = true;
    output.isImagOnly = false;
    output.name = equation(input.name || 'f', false);
    return output;
  }

  getEquation(inputVar = 'f') { return this.constructor.equation(inputVar); }

  static getMetadata() {
    return {
      id: 'gamma',
      name: 'Gamma',
      symbol: '\\Gamma',
      description: 'Apply the Euler gamma function to the real channel. Zero and negative integers have no value.',
      category: 'Math',
      docPath: '/operations/math/gamma.md',
      mathDefinition: 'g[x] = ' + gammaEquation('f[x]'),
      complexNote: 'Ignores the imaginary input. The output is real.',
      parameters: [],
    };
  }
}
