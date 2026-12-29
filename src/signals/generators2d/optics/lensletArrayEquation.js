import { fmt, fmtCompactLatex } from '../../equationFormatting.js';

export function lensletArrayEquation(params, variables = ['x', 'y'], latex = false, formatNumber = fmtCompactLatex) {
  if (params.fillFactor === 0) return '0';
  const format = latex ? formatNumber : fmt;
  const p = format(params.lensletPitch), fill = format(params.fillFactor);
  const pitch = format(params.pixelPitch), wavelength = format(params.wavelength), focal = format(params.lensletFocalLength);
  const [x, y] = variables;
  const hex = params.configuration === 'circular-hex';
  const square = params.configuration === 'square';
  if (latex) {
    const dx = hex ? `(${x}-c_x)` : `q(${x})`;
    const dy = hex ? `(${y}-c_y)` : `q(${y})`;
    const r2 = `${dx}^2+${dy}^2`;
    const aperture = square ? `\\max(|${dx}|,|${dy}|)\\le\\frac{(${fill})(${p})}{2}`
      : `${r2}\\le\\left[\\frac{(${fill})(${p})}{2}\\right]^2`;
    const coordinates = hex
      ? `\\mathbf c=\\operatorname*{arg\\,min}_{\\mathbf a\\in L}\\|(${x},${y})-\\mathbf a\\|,\\quad L=\\left\\{\\left((${p})(m+\\tfrac12+\\tfrac12(n\\bmod2)),\\tfrac{\\sqrt3}{2}(${p})(n+\\tfrac12)\\right):m,n\\in\\mathbb Z\\right\\}`
      : `q(t)=t-(${p})\\left\\lfloor\\frac{t}{${p}}\\right\\rfloor-\\frac{${p}}{2}`;
    return `\\begin{cases}\\exp\\left[-\\imagunit\\,\\frac{\\pi (${pitch})^2\\left[${r2}\\right]}{(${wavelength})\\cdot(${focal})}\\right] & ${aperture}\\\\0 & \\text{otherwise}\\end{cases},\\quad ${coordinates}`;
  }
  const dx = hex ? `(${x}-cx)` : `q(${x})`;
  const dy = hex ? `(${y}-cy)` : `q(${y})`;
  const r2 = `${dx}^2 + ${dy}^2`;
  const aperture = square ? `max(abs(${dx}), abs(${dy})) <= (${fill}) * (${p}) / 2`
    : `${r2} <= ((${fill}) * (${p}) / 2)^2`;
  const coordinates = hex
    ? `(cx,cy) is the nearest center in { ((${p}) * (m + 1/2 + (n mod 2)/2), sqrt(3)/2 * (${p}) * (n + 1/2)) : m,n integers }`
    : `q(t) = t - (${p}) * floor(t / (${p})) - (${p}) / 2`;
  return `exp(-{{imaginaryUnit}} * π * (${pitch})^2 * (${r2}) / ((${wavelength}) * (${focal}))) if ${aperture}; 0 otherwise; ${coordinates}`;
}
