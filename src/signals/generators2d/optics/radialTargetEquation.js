import { fmtExactLatex, fmtWithOffset } from '../../equationFormatting.js';

export function radialTargetEquation(type, p, variables = ['x', 'y'], latex = false, formatNumber = fmtExactLatex) {
  const f = latex ? formatNumber : String;
  const x = fmtWithOffset(variables[0] ?? 'x', p.centerX, f), y = fmtWithOffset(variables[1] ?? 'y', p.centerY, f);
  const hard = type === 'siemens-star', cycles = f(p.spokeCount / (hard ? 2 : 1));
  const radius = p.diameter === undefined ? (latex ? '\\tfrac12\\min(N_x,N_y)' : 'min(Nx, Ny)/2') : f(p.diameter / 2);
  const wave = latex ? (hard ? `\\operatorname{sgn}\\!\\left(\\cos(${cycles}\\theta)\\right)` : `\\cos(${cycles}\\theta)`)
    : (hard ? `sgn(cos(${cycles} * θ))` : `cos(${cycles} * θ)`);
  if (!latex) return `0.5 * (1 + (${f(p.contrast)}) * ${wave}) if r ≤ ${radius}, 0 otherwise; r = hypot(${x}, ${y}); θ = atan2(${y}, ${x}) for r > 0, θ = 0 at r = 0${hard ? '; sgn(0) = 0' : ''}`;
  return `\\begin{gathered}\\begin{cases}\\tfrac12[1+(${f(p.contrast)})${wave}]&r\\le ${radius}\\\\0&\\text{otherwise}\\end{cases}\\\\r=\\sqrt{(${x})^2+(${y})^2},\\quad\\theta=\\begin{cases}\\operatorname{atan2}(${y},${x})&r>0\\\\0&r=0\\end{cases}${hard ? '\\\\ \\operatorname{sgn}(0)=0' : ''}\\end{gathered}`;
}
