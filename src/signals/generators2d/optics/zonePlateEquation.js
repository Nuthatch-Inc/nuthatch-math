import { fmt, fmtCompactLatex, fmtWithOffset } from '../../equationFormatting.js';

export function zonePlateEquation(params, variables = ['x', 'y'], latex = false, formatNumber = fmtCompactLatex) {
  const format = latex ? formatNumber : fmt;
  const x = fmtWithOffset(variables[0], params.centerX, format);
  const y = fmtWithOffset(variables[1], params.centerY, format);
  const pitch = format(params.pixelPitch), wavelength = format(params.wavelength), focal = format(params.focalLength);
  const smooth = latex
    ? `\\tfrac12\\left[1+\\cos\\left(\\frac{\\pi ${pitch}^2\\left[(${x})^2+(${y})^2\\right]}{${wavelength}\\cdot(${focal})}\\right)\\right]`
    : `0.5 * (1 + cos(π * (${pitch})^2 * ((${x})^2 + (${y})^2) / ((${wavelength}) * (${focal}))))`;
  if (params.binaryThreshold === null) return smooth;
  const threshold = format(params.binaryThreshold);
  return latex ? `\\begin{cases}1 & ${smooth} \\geq ${threshold}\\\\0 & \\text{otherwise}\\end{cases}`
    : `1 if ${smooth} >= ${threshold}; 0 otherwise`;
}
