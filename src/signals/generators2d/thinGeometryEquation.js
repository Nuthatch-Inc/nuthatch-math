import { fmtExactLatex } from '../equationFormatting.js';
import { rotatedCoordinatesEquation } from './rotatedCoordinatesEquation.js';

/** The generated expression describes the finite sampled model, including its edge rule. */
export function thinGeometryEquation(type, p, variables = ['x', 'y'], latex = false, formatNumber = fmtExactLatex) {
  const f = latex ? formatNumber : String;
  const [u, v] = rotatedCoordinatesEquation(p, variables, latex, f);
  const a = f(p.amplitude), h = f(p.thickness / 2);
  if (!latex) {
    const shape = type === 'line-delta' ? 'C(|u|)' : type === 'cross' ? 'max(C(|u|), C(|v|))' :
      `max(C(||u| - ${f(p.width / 2)}|) × 1[|v| ≤ ${f((p.height + p.thickness) / 2)}], C(||v| - ${f(p.height / 2)}|) × 1[|u| ≤ ${f((p.width + p.thickness) / 2)}])`;
    const coverage = p.smoothEdge ? `C(d) = 1 - 3t² + 2t³, t = min(1, max(0, d - ${h} + 1/2))` : `C(d) = 1 if d ≤ ${h}, 0 otherwise`;
    return `${a} × ${shape}; u = ${u}${type === 'line-delta' ? '' : `; v = ${v}`}; ${coverage}`;
  }
  const C = d => `C\\!\\left(${d}\\right)`;
  const shape = type === 'line-delta' ? C('|u|') : type === 'cross' ? `\\max\\left(${C('|u|')},${C('|v|')}\\right)` :
    `\\max\\left(${C(`\\left||u|-(${f(p.width / 2)})\\right|`)}\\mathbf1_{|v|\\le ${f((p.height + p.thickness) / 2)}},${C(`\\left||v|-(${f(p.height / 2)})\\right|`)}\\mathbf1_{|u|\\le ${f((p.width + p.thickness) / 2)}}\\right)`;
  const coverage = p.smoothEdge ? `C(d)=1-3t^2+2t^3,\\quad t=\\min(1,\\max(0,d-(${h})+\\tfrac12))` :
    `C(d)=\\begin{cases}1&d\\le ${h}\\\\0&\\text{otherwise}\\end{cases}`;
  return `\\begin{gathered}${a}\\,${shape}\\\\u=${u}${type === 'line-delta' ? '' : `,\\quad v=${v}`}\\\\${coverage}\\end{gathered}`;
}
