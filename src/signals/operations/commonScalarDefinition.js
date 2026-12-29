import { fmtExactLatex } from '../equationFormatting.js';

export function powerParameterError(params = {}, gpu = false) {
  const n = params.n === undefined ? 2 : params.n;
  if (typeof n !== 'number' || !Number.isFinite(n)) return 'Exponent must be a finite real number.';
  if (gpu && (!Number.isFinite(Math.fround(n)) || (n !== 0 && Math.fround(n) === 0))) {
    return 'Exponent must fit the GPU floating-point range.';
  }
  return null;
}

/** Full expressions; calculator cells use stable function names before (operand). */
export function commonScalarEquation(id, operand, params = {}, latex = true, formatNumber = fmtExactLatex) {
  if (id === 'power') return latex ? `\\left(${operand}\\right)^{${formatNumber(params.n ?? 2)}}` : `(${operand})^(${params.n ?? 2})`;
  if (id === 'exp') return latex ? `e^{${operand}}` : `exp(${operand})`;
  if (id === 'invert') return latex ? `\\frac{1}{${operand}}` : `1/(${operand})`;
  return null;
}

export const powerDefinition = {
  mathDefinition: 'f^n=|f|^n e^{\\imagunit n\\arg(f)},\\quad f\\ne0',
  complexNote: 'Use 2 to square each value, 0.5 for its principal square root or −1 for its reciprocal.',
};

export const invertDefinition = {
  mathDefinition: '\\operatorname{inv}(f)=\\begin{cases}1/f & f\\ne0\\\\0 & f=0\\end{cases}',
  complexNote: 'At zero, Invert returns zero and Power with exponent −1 reports infinity.',
};

export const squareDefinition = {
  mathDefinition: '(a+\\imagunit b)^2=(a^2-b^2)+2ab\\imagunit',
  complexNote: 'To square the magnitude and discard the phase, choose Squared Magnitude.',
};

export const squareRootDefinition = {
  mathDefinition: '\\sqrt{f}=\\sqrt{|f|}\\,e^{\\imagunit\\arg(f)/2},\\quad f\\ne0',
  complexNote: 'For a negative real input, the principal square root has a positive imaginary part. The square root of zero is zero.',
};

export const exponentialDefinition = {
  mathDefinition: 'e^{a+\\imagunit b}=e^a(\\cos b+\\imagunit\\sin b)',
  complexNote: 'The real part a sets the output magnitude through exp(a). The imaginary part b sets the angle in radians.',
};

export const COMMON_SCALAR_SYMBOLS = Object.freeze({power: '\\operatorname{pow}', exp: '\\exp', invert: '\\operatorname{inv}'});

export function gammaEquation(operand, latex = true) {
  return latex ? '\\Gamma(\\operatorname{Re}(' + operand + '))' : 'Γ(Re(' + operand + '))';
}

export function digammaEquation(operand, latex = true) {
  return latex ? '\\psi(\\operatorname{Re}(' + operand + '))' : 'ψ(Re(' + operand + '))';
}
