import { fmt, fmtCompactLatex, fmtWithOffset } from '../../equationFormatting.js';

// Complex-q form, with every quantity substituted: no undefined w(z), R(z),
// or hidden physical-versus-pixel conversion in a composed signal expression.
export function gaussianBeamEquation(p, variables = ['x', 'y'], latex = false, formatNumber = fmtCompactLatex) {
  if (p.amplitude === 0) return '0';
  const format = latex ? formatNumber : fmt;
  const x = fmtWithOffset(variables[0], p.centerX, format);
  const y = fmtWithOffset(variables[1], p.centerY, format);
  const [a, w, d, l, z] = [p.amplitude, p.waist, p.pixelPitch, p.wavelength, p.propagationDistance].map(format);
  if (latex) {
    const rho = `\\frac{(${x})^2+(${y})^2}{(${w})^2}`;
    if (p.propagationDistance === 0) return `(${a})\\exp\\left[-${rho}\\right]`;
    const q = `\\left(1+\\imagunit\\,\\frac{(${z})(${l})}{\\pi\\left[(${w})(${d})\\right]^2}\\right)`;
    return `\\frac{(${a})\\exp\\left[\\imagunit\\,2\\pi\\,\\frac{(${z})}{(${l})}\\right]}{${q}}\\exp\\left[-\\frac{${rho}}{${q}}\\right]`;
  }
  const rho = `((${x})^2 + (${y})^2) / (${w})^2`;
  if (p.propagationDistance === 0) return `(${a}) * exp(-(${rho}))`;
  const q = `(1 + {{imaginaryUnit}} * (${z}) * (${l}) / (π * ((${w}) * (${d}))^2))`;
  return `(${a}) * exp({{imaginaryUnit}} * 2 * π * (${z}) / (${l})) / ${q} * exp(-(${rho}) / ${q})`;
}
