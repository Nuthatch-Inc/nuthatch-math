import { fmtExactLatex, fmtWithOffset } from '../equationFormatting.js';

export function ringDeltaEquation(p, variables = ['x', 'y'], latex = false, formatNumber = fmtExactLatex) {
  const f = latex ? formatNumber : String;
  const x = fmtWithOffset(variables[0] ?? 'x', p.centerX, f);
  const y = fmtWithOffset(variables[1] ?? 'y', p.centerY, f);
  const a = f(p.amplitude), r = f(p.radius), h = f(p.thickness / 2);
  if (!latex) {
    const coverage = p.smoothEdge ? `C(d) = 1 - 3t² + 2t³, t = min(1, max(0, d - ${h} + 1/2))` : `C(d) = 1 if d ≤ ${h}, 0 otherwise`;
    return `${a} × C(|r - ${r}|); r = sqrt((${x})² + (${y})²); ${coverage}`;
  }
  const coverage = p.smoothEdge ? `C(d)=1-3t^2+2t^3,\\quad t=\\min(1,\\max(0,d-(${h})+\\tfrac12))` :
    `C(d)=\\begin{cases}1&d\\le ${h}\\\\0&\\text{otherwise}\\end{cases}`;
  return `\\begin{gathered}${a}\\,C\\!\\left(|r-(${r})|\\right)\\\\r=\\sqrt{(${x})^2+(${y})^2}\\\\${coverage}\\end{gathered}`;
}
