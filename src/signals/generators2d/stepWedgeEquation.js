import { fmt, fmtCompactLatex } from '../equationFormatting.js';
import { rotatedCoordinatesEquation } from './rotatedCoordinatesEquation.js';

export function stepWedgeEquation(p, variables = ['x','y'], latex = false, formatNumber = fmtCompactLatex) {
  const f=latex ? formatNumber :fmt,[u,v]=rotatedCoordinatesEquation(p, variables, latex, f);
  if (latex) {
    const k=`\\min\\!\\left(${p.numSteps-1},\\left\\lfloor ${p.numSteps}\\left(\\frac{${u}}{${f(p.width)}}+\\frac12\\right)\\right\\rfloor\\right)`;
    return `\\begin{cases}\\frac{${f(p.amplitude)}}{${p.numSteps-1}}${k} & `+
      `\\left|${u}\\right|\\le\\frac{${f(p.width)}}2\\ \\text{ and }\\ \\left|${v}\\right|\\le\\frac{${f(p.height)}}2\\\\0 & \\text{otherwise}\\end{cases}`;
  }
  return `${f(p.amplitude)} × min(${p.numSteps-1}, floor(${p.numSteps} × (${u}/${f(p.width)} + 1/2))) / ${p.numSteps-1}`+
    ` if |${u}| ≤ ${f(p.width)}/2 and |${v}| ≤ ${f(p.height)}/2; 0 otherwise`;
}
