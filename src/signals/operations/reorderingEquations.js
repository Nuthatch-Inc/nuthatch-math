import { fmtExportLatex } from '../equationFormatting.js';

export function shiftSymbol(shift = 0, format = fmtExportLatex) {
  // Integer sample counts (and the 2D integer pair) stay exact. A fractional
  // delay can require scientific notation, where plain "1e-7" is invalid math.
  const fractional = Number.isFinite(shift) && !Number.isInteger(shift);
  const method = fractional ? '^{\\mathrm{Fourier}}' : '';
  return `\\operatorname{shift}${method}_{${fractional ? format(shift) : shift}}`;
}

// Operator notation applies to the entire operand, including nested expressions.
export function shiftEquation(input, shift, format) {
  return `${shiftSymbol(shift, format)}\\left[${input}\\right]`;
}

export function reverseEquation(input) {
  return `\\overleftarrow{${input}}`;
}
