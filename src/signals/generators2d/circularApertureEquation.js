import { fmt, fmtCompactLatex, fmtWithOffset } from '../equationFormatting.js';

export function circularApertureEquation(name, params, variables = ['x', 'y'], latex = false, formatNumber = fmtCompactLatex) {
  const format = latex ? formatNumber : fmt;
  const x = fmtWithOffset(variables[0], params.centerX, format);
  const y = fmtWithOffset(variables[1], params.centerY, format);
  const amplitude = params.amplitude === 1 ? '' : `${format(params.amplitude)}${latex ? ' \\cdot ' : ' × '}`;
  return latex
    ? `${amplitude}\\mathrm{${name}}\\left(\\frac{\\sqrt{(${x})^2+(${y})^2}}{${format(params.width)}}\\right)`
    : `${amplitude}${name}(sqrt((${x})^2 + (${y})^2) / ${format(params.width)})`;
}
