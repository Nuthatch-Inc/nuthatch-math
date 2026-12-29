import { fmtBoundaryLatex, fmtCompactLatex } from '../equationFormatting.js';

const symbols = { add: '+', subtract: '-', multiply: '\\times' };

// Operands may themselves be sums or differences. Preserve their grouping in
// both operation equations and educational displays.
export function arithmeticEquation(id, a, b, { epsilon = 1e-10 } = {}, format = fmtCompactLatex) {
  if (id === 'divide') {
    return `\\frac{\\left(${a}\\right)\\overline{\\left(${b}\\right)}}{\\max\\left(\\left|${b}\\right|^2,${format(epsilon)}\\right)}`;
  }
  if (!symbols[id]) throw new Error(`Unknown arithmetic operation: ${id}`);
  return `\\left(${a}\\right) ${symbols[id]} \\left(${b}\\right)`;
}

// In a plot title, expanding the denominator of a nested Divide at every
// level would double the displayed branch with each step. Keep ε explicit.
export function arithmeticCaption(node, left, right, latex = false) {
  const { operationId: id, rightOperand, params } = node;
  if (id === 'divide' && rightOperand?.operationId) {
    const floor = params?.epsilon ?? 1e-10;
    return latex
      ? `\\operatorname{Divide}_{\\epsilon=${fmtBoundaryLatex(floor)}}\\left(${left}, ${right}\\right)`
      : `Divide[ε=${floor}](${left}, ${right})`;
  }
  return latex && (id === 'divide' || id === 'multiply')
    ? arithmeticEquation(id, left, right, params, fmtBoundaryLatex)
    : arithmeticPlainEquation(id, left, right, params);
}

export function arithmeticName(id, a, b, { epsilon = 1e-10 } = {}) {
  if (id === 'divide') return `D_${epsilon}(${a}, ${b})`;
  return `((${a}) ${id === 'multiply' ? '×' : symbols[id]} (${b}))`;
}

// Plain-text legends cannot render LaTeX. Keep grouping and the same explicit
// squared-magnitude floor as the mathematical equation.
export function arithmeticPlainEquation(id, a, b, { epsilon = 1e-10 } = {}) {
  if (id === 'divide') return `(${a}) × conj(${b}) / max(|${b}|², ${epsilon})`;
  return arithmeticName(id, a, b);
}
