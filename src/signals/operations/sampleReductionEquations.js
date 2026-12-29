// Shared notation for the operation model, calculator and visualization labels.
export function normalizeSymbol(mode) {
  return mode === 'peak' ? '\\mathcal{N}_\\infty' : '\\mathcal{N}_2';
}

export function normalizeEquation(operand = 'f', mode = 'energy') {
  return `${normalizeSymbol(mode)}\\left(${operand}\\right)`;
}

export function normalizeLessonDefinition({ mode } = {}) {
  const p = mode === 'peak' ? '\\infty' : '2';
  return `${normalizeEquation('f', mode)}=\\begin{cases}\\dfrac{f}{\\lVert f\\rVert_${p}} & f\\ne 0 \\\\ 0 & f=0\\end{cases}`;
}

export function normalizeParameters() {
  return [{
    name: 'mode', displayName: 'Mode', type: 'select', default: 'energy',
    options: [
      { value: 'energy', label: 'Energy', description: 'The squared magnitudes add up to 1 for a nonzero input.' },
      { value: 'peak', label: 'Peak magnitude', description: 'The largest magnitude becomes 1 for a nonzero input.' },
    ],
  }];
}

export const normalizeNote = 'All samples share one divisor. An all-zero input stays zero.';

export function subtractMeanEquation(operand = 'f') {
  return `\\left(${operand}\\right) - \\mu_{\\left(${operand}\\right)}`;
}

export function componentAbsEquation(operand = 'f') {
  return `\\left|\\operatorname{Re}\\left(${operand}\\right)\\right| + \\imagunit\\left|\\operatorname{Im}\\left(${operand}\\right)\\right|`;
}
