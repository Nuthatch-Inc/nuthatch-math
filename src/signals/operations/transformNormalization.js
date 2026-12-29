// Keep the saved values stable while showing the actual divisors.
export const transformNormalization1D = {
  name: 'normalization',
  displayName: 'Normalization',
  type: 'select',
  options: [
    { value: 'rootN', label: 'Divide by √N (unitary)' },
    { value: 'N', label: 'Divide by N' },
    { value: 'none', label: 'None (raw output)' },
  ],
  default: 'rootN',
  description: 'Output scaling',
};

const modes = {
  1: transformNormalization1D.options.map(option => option.value),
  2: ['none', 'n', 'root-n'],
};

export function validateTransformNormalization(value, dimension = 1) {
  if (!modes[dimension]?.includes(value)) {
    throw new RangeError(`Unsupported ${dimension}D transform normalization: ${value}`);
  }
  return value;
}

export function transformDivisorLatex(normalization, dimensions = 1) {
  const count = dimensions === 2 ? 'MN' : 'N';
  const root = '\\sqrt{' + count + '}';
  const divisors = { none: '1', N: count, rootN: root, n: count, 'root-n': root };
  if (!Object.hasOwn(divisors, normalization)) throw new RangeError('Unsupported transform normalization');
  return divisors[normalization];
}

// Compact plain text in Matrix and the 2D plots. FFT controls use M × N
// in 2D, while Hartley calls the total number of samples N in both Operators.
export function transformCaption(name, input, normalization, dimensions = 1) {
  const total = dimensions === 2 && name !== 'ℋ' ? '(MN)' : 'N';
  const mode = normalization ?? (dimensions === 2 ? 'root-n' : 'rootN');
  const divisor = !modes[dimensions].includes(mode) ? '?' : mode === 'none' ? '1'
    : mode === 'N' || mode === 'n' ? total : '√' + total;
  return `${name}(${input}) ÷ ${divisor}`;
}

export function fourierEquation(inverse, input, normalization = 'rootN', dimensions = 1) {
  const divisor = transformDivisorLatex(normalization, dimensions);
  return `\\operatorname{${inverse ? 'IFFT' : 'FFT'}}_{${divisor}}\\left\\{${input}\\right\\}`;
}

// Expanded classroom definition for the parameter panel. The 2D sample count
// is MN; parameter names retain their existing 1D/2D serialization conventions.
export function fourierDefinition(inverse, dimension = 1, normalization = dimension === 1 ? 'rootN' : 'root-n') {
  validateTransformNormalization(normalization, dimension);
  const divisor = transformDivisorLatex(normalization, dimension);
  const scale = divisor === '1' ? '' : `\\frac{1}{${divisor}}\\allowbreak `;
  if (dimension === 1) {
    return inverse
      ? `f[n] = ${scale}\\sum_{\\xi=0}^{N-1} F[\\xi] \\cdot e^{\\imagunit 2\\pi \\xi n / N}`
      : `F[\\xi] = ${scale}\\sum_{n=0}^{N-1} f[n] \\cdot e^{-\\imagunit 2\\pi \\xi n / N}`;
  }
  const angle = ',\\quad \\theta = 2\\pi(ux/M + vy/N)';
  return inverse
    ? `f(x,y) = ${scale}\\sum_{u=0}^{M-1} \\sum_{v=0}^{N-1}\\allowbreak F(u,v) \\cdot e^{\\imagunit \\theta}${angle}`
    : `F(u,v) = ${scale}\\sum_{x=0}^{M-1} \\sum_{y=0}^{N-1}\\allowbreak f(x,y) \\cdot e^{-\\imagunit \\theta}${angle}`;
}

export function hartleyDefinition(dimension, { normalization = dimension === 1 ? 'rootN' : 'root-n' } = {}) {
  const divisor = transformDivisorLatex(normalization);
  const scale = divisor === '1' ? '' : `\\frac{1}{${divisor}}\\allowbreak `;
  const sum = dimension === 1
    ? `H[\\xi] = ${scale}\\sum_{n=0}^{N-1} f[n]`
    : `H[u,v] = ${scale}\\sum_{x,y} f[x,y]`;
  const angle = dimension === 1 ? '2\\pi \\xi n/N' : '2\\pi(ux/N_x + vy/N_y)';
  return `${sum}\\allowbreak (\\cos\\theta + \\sin\\theta),\\quad \\theta = ${angle}`;
}

// H_d denotes the CAS sum divided by d, as defined in the handbook.
export function hartleyEquation(input, normalization = 'rootN') {
  const divisor = transformDivisorLatex(normalization);
  return `\\mathcal{H}_{${divisor}}\\left\\{${input}\\right\\}`;
}

export function hankelSymbol(direction, latex = true, order = 0) {
  if (!Number.isInteger(order) || order < 0) return '?';
  const inverse = direction === 'inverse';
  if (latex) return '\\mathcal{H}_{' + order + '}' + (inverse ? '^{-1}' : '');
  const digits = String(order).replace(/\d/g, digit => '₀₁₂₃₄₅₆₇₈₉'[digit]);
  return 'Hankel' + digits + (inverse ? '⁻¹' : '');
}
