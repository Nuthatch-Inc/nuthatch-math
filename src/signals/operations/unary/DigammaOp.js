import { digammaEquation } from '../commonScalarDefinition.js';
import { GammaOp, digammaNearOne } from './GammaOp.js';

// Recurrence and reflection, DLMF §5.5. Away from the poles use the
// logarithmic asymptotic expansion (§5.11.2) without evaluating Γ itself.
export function realDigamma(x) {
  if (!Number.isFinite(x) || (x <= 0 && Number.isInteger(x))) return NaN;
  if (Math.abs(x) <= .5) return digammaNearOne(x) - 1 / x;
  if (x < 0) {
    // Reduce before multiplying by π. Near a half integer evaluate the
    // complementary tangent to retain exact zero and its neighboring signs.
    const r = x - Math.round(x);
    const cot = Math.abs(r) <= .25 ? 1 / Math.tan(Math.PI * r)
      : Math.sign(r) * Math.tan(Math.PI * (.5 - Math.abs(r)));
    return realDigamma(1 - x) - Math.PI * cot;
  }
  if (x < 12) {
    const n = Math.round(x), r = x - n;
    let value = digammaNearOne(r);
    for (let k = 1; k < n; k++) value += 1 / (k + r);
    return value;
  }
  // The first omitted term has magnitude ≤ 1/(12 x^14).
  const inv = 1 / x, t = inv * inv;
  return Math.log(x) - .5 * inv - t * (1/12 - t * (1/120 - t * (1/252
    - t * (1/240 - t * (1/132 - t * (691/32760))))));
}

export class DigammaOp extends GammaOp {
  static scalar = realDigamma;
  static equation = digammaEquation;

  static getMetadata() {
    return {
      ...super.getMetadata(),
      id: 'digamma', name: 'Digamma', symbol: '\\psi',
      description: 'Apply the logarithmic derivative of Gamma to the real channel. Zero and negative integers have no value.',
      docPath: '/operations/math/digamma.md',
      mathDefinition: 'g[x] = ' + digammaEquation('f[x]'),
    };
  }
}
