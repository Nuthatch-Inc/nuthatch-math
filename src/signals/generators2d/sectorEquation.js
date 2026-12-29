import { fmtExactLatex, fmtWithOffset } from '../equationFormatting.js';

export function sectorEquation(p, variables = ['x', 'y'], latex = false, formatNumber = fmtExactLatex) {
  const f = latex ? formatNumber : String;
  const x = fmtWithOffset(variables[0] ?? 'x', p.centerX, f), y = fmtWithOffset(variables[1] ?? 'y', p.centerY, f);
  const a = f(p.amplitude), r = f(p.width / 2), angle = f(p.centerAngle), half = f(p.angularWidth / 2);
  if (!latex) return `${a} if r = 0 or (0 < r ≤ ${r} and |wrap(θ - (${angle}))| ≤ ${half}), 0 otherwise; r = sqrt((${x})² + (${y})²); θ = atan2(${y}, ${x}) for r > 0; wrap into [-π, π]`;
  return `\\begin{gathered}\\begin{cases}${a}&r=0\\\\${a}&0<r\\le ${r},\\ |\\operatorname{wrap}(\\theta-(${angle}))|\\le ${half}\\\\0&\\text{otherwise}\\end{cases}\\\\r=\\sqrt{(${x})^2+(${y})^2},\\quad\\theta=\\operatorname{atan2}(${y},${x})\\ (r>0)\\\\\\operatorname{wrap}:\\ [-\\pi,\\pi]\\end{gathered}`;
}
