import { fmt, fmtCompactLatex, fmtWithOffset } from '../../equationFormatting.js';

export function thinLensEquation(params, variables = ['x', 'y'], latex = false, formatNumber = fmtCompactLatex) {
  const format = latex ? formatNumber : fmt;
  const x = fmtWithOffset(variables[0], params.centerX, format);
  const y = fmtWithOffset(variables[1], params.centerY, format);
  const pitch = format(params.pixelPitch), wavelength = format(params.wavelength), focal = format(params.focalLength);
  return latex
    ? `\\exp\\left[-\\imagunit\\,\\frac{\\pi (${pitch})^2\\left[(${x})^2+(${y})^2\\right]}{(${wavelength})\\cdot(${focal})}\\right]`
    : `exp(-{{imaginaryUnit}} * π * (${pitch})^2 * ((${x})^2 + (${y})^2) / ((${wavelength}) * (${focal})))`;
}
