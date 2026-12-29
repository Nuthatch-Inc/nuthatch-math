import { pairAverageOption } from './correlationParameters.js';

function productNormalization(kind, normalize) {
  return normalize ?? (kind === 'convolve' ? 'filter-standard'
    : kind === 'correlate' ? 'reference-energy' : 'coefficient');
}

// A step label names the normalization once. Expanding a reference or a
// nested autocorrelation in its own denominator would repeat entire branches.
export function correlationCaption(kind, first, second, params = {}, { dimensions = 1, latex = false } = {}) {
  const mode = productNormalization(kind, params.normalize);
  // Only the 1D operators offer zero extension. Ignore any such field
  // in an imported 2D calculation, just as the evaluator and formula do.
  const zero = dimensions === 1 && params.boundary === 'zero';
  const label = {
    none: 'raw', 'filter-standard': 'filter sum to 1', 'filter-energy': 'filter unit energy',
    'reference-standard': 'reference sum to 1', 'reference-energy': 'reference unit energy',
    'output-standard': '÷N', 'output-energy': '÷√N', biased: '÷N',
    'output-coefficient': 'coefficient', 'output-projection': '÷ reference energy',
    coefficient: 'coefficient', [pairAverageOption.value]: zero ? '÷(N−|n|)' : '÷N',
  }[mode] ?? '?';
  const auto = kind === 'autocorrelate';
  const symbol = auto ? 'Autocorr' : kind === 'convolve' ? '*' : '⋆';
  if (!latex) {
    const op = symbol + (zero ? '₀' : '') + '[' + label + ']';
    return auto ? op + '(' + first + ')' : '(' + first + ') ' + op + ' (' + second + ')';
  }
  const tag = mode === pairAverageOption.value && zero ? '\\div(N-\\lvert n\\rvert)'
    : label === '÷N' ? '\\div N' : label === '÷√N' ? '\\div\\sqrt{N}'
      : label.startsWith('÷') ? '\\div\\text{ reference energy}' : '\\text{' + label + '}';
  const op = auto ? '\\operatorname{Autocorr}' : kind === 'convolve' ? '*' : '\\star';
  const tagged = op + (zero ? '_{0}' : '') + '[' + tag + ']';
  return auto ? tagged + '\\left(' + first + '\\right)'
    : '\\left(' + first + '\\right)\\,' + tagged + '\\,\\left(' + second + '\\right)';
}

// Subscript zero denotes zero extension on the input grid. The norm is the discrete
// L2 norm over all input samples; N is total sample count in either dimension.
export function correlationEquation(kind, first, second, normalize, boundary, latex = true) {
  const mode = productNormalization(kind, normalize);
  const group = x => latex ? `\\left(${x}\\right)` : `(${x})`;
  const norm = x => latex ? `\\left\\lVert ${x}\\right\\rVert_2` : `‖${x}‖₂`;
  const ratio = (a, b) => latex ? `\\frac{${a}}{${b}}` : `(${a}) ÷ (${b})`;
  const op = kind === 'convolve' ? '*' : latex ? '\\star' : '⋆';
  const symbol = boundary !== 'zero' ? op : latex ? `\\mathbin{${op}_{0}}` : op + '₀';
  const a = group(first);
  if (mode === 'filter-standard' || mode === 'reference-standard') {
    // Keep normalization inside the second operand: correlation conjugates
    // its divisor too, which matters when the reference sum is complex.
    const sum = latex ? `\\operatorname{sum}${group(second)}` : `sum(${second})`;
    return `${a} ${symbol} ${group(ratio(second, sum))}`;
  }
  const raw = `${a} ${symbol} ${group(kind === 'autocorrelate' ? first : second)}`;
  const square = latex ? '^2' : '²';
  if (mode === pairAverageOption.value && boundary === 'zero') {
    return ratio(group(raw) + '[n]', latex ? 'N-\\lvert n\\rvert' : 'N−|n|');
  }
  if (mode === pairAverageOption.value) return ratio(raw, 'N');
  if (mode === 'output-standard' || mode === 'biased') return ratio(raw, 'N');
  if (mode === 'output-energy') return ratio(raw, latex ? '\\sqrt{N}' : '√N');
  if (mode === 'output-coefficient') return ratio(raw, norm(first) + (latex ? '' : ' × ') + norm(second));
  if (mode === 'output-projection') return ratio(raw, norm(second) + square);
  if (mode === 'coefficient') return ratio(raw, norm(first) + square);
  if (mode === 'filter-energy' || mode === 'reference-energy') return ratio(raw, norm(second));
  return raw;
}
