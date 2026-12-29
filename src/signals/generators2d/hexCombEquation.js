import { fmtExactLatex } from '../equationFormatting.js';
import { rotatedCoordinatesEquation } from './rotatedCoordinatesEquation.js';

export function hexCombEquation(p, variables = ['x', 'y'], latex = false, formatNumber = fmtExactLatex) {
  const f = latex ? formatNumber : String;
  const [u, v] = rotatedCoordinatesEquation(p, variables, latex, f);
  const a = f(p.spacing), A = f(p.amplitude), h = f(p.thickness / 2);
  if (!latex) {
    const coverage = p.smoothEdge ? `C(d) = 1 - 3t² + 2t³, t = min(1, max(0, d - ${h} + 1/2))` : `C(d) = 1 if d ≤ ${h}, 0 otherwise`;
    return `${A} × C(d); d = min over integers n,m of sqrt((u - ${a} × (n + m/2))² + (v - ${a} × sqrt(3) × m/2)²); u = ${u}; v = ${v}; ${coverage}`;
  }
  const coverage = p.smoothEdge ? `C(d)=1-3t^2+2t^3,\\quad t=\\min(1,\\max(0,d-(${h})+\\tfrac12))` :
    `C(d)=\\begin{cases}1&d\\le ${h}\\\\0&\\text{otherwise}\\end{cases}`;
  return `\\begin{gathered}${A}\\,C(d)\\\\d=\\min_{n,m\\in\\mathbb Z}\\sqrt{\\left[u-(${a})(n+\\tfrac m2)\\right]^2+\\left[v-(${a})\\tfrac{\\sqrt3m}{2}\\right]^2}\\\\u=${u},\\quad v=${v}\\\\${coverage}\\end{gathered}`;
}
