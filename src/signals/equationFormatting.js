/**
 * Equation Formatting Utilities
 *
 * Shared number formatting functions for use in getEquation() and getLatexEquation()
 * methods across all signal generators (1D and 2D).
 *
 * Keep ordinary values stable during dragging without displaying small nonzero
 * physical scales as zero. Formatting is presentation only, never a model edit.
 */

/**
 * Format a number for display in equations.
 * Uses two decimal places normally and three significant digits for very small
 * or large values. Scientific notation must be encoded separately for LaTeX.
 * @param {number} val - Number to format
 * @returns {string} Formatted string
 * @example
 * fmt(64) => "64.00"
 * fmt(64.5) => "64.50"
 * fmt(64.256) => "64.26"
 */
export function fmt(val) {
  return formatEquationNumber(val, false, false);
}

export function fmtLatex(val) {
  return formatEquationNumber(val, true, false);
}

export function fmtCompactLatex(val) {
  return formatEquationNumber(val, true, true);
}

/** Preserve the entered number, including parity-sensitive power exponents. */
export function fmtExactLatex(val) {
  const [mantissa, exponent] = String(val).split('e');
  return exponent === undefined ? mantissa : `${mantissa} \\times 10^{${Number(exponent)}}`;
}

/** Lossless numeric export, grouped for use in denominators and exponents too.
 * This preserves the stored JavaScript number, not additional measurement digits.
 * Pass it into the same equation builders used by compact previews. */
export function fmtExportLatex(val) {
  const text = fmtExactLatex(val);
  return String(val).includes('e') ? `\\left(${text}\\right)` : text;
}

const useExponent = magnitude => magnitude > 0 && (magnitude < 0.01 || magnitude >= 1e6);

// At a decision boundary even one lost digit can change the answer. Keep
// the usual scientific notation, but retain the full stored mantissa.
export function fmtBoundaryLatex(value) {
  if (!Number.isFinite(value)) return String(value);
  return useExponent(Math.abs(value)) ? fmtExportLatex(value.toExponential()) : fmtExactLatex(value);
}

// Keep the usual two places in Edit whenever they reproduce the setting.
export function fmtBoundary(value) {
  const text = fmt(value);
  return Number(text) === value ? text : String(value);
}

// Mark one displayed calculation, even when several inline numbers lost
// digits. Named settings supply their own callback to mark only that value.
export function withEquationRounding(formatNumber, render) {
  if (!formatNumber) return render();
  let rounded = false;
  const mark = () => { rounded = true; };
  // A formatter used with Array.map also receives the array index.
  const text = render((value, onRound) => formatNumber(value, typeof onRound === 'function' ? onRound : mark));
  return rounded ? text + '\\quad\\text{(rounded settings)}' : text;
}

// Compare the digits before typesetting them. Zero padding and changes of
// scientific notation do not by themselves make a setting approximate.
function latexFormatter(digits) {
  return (value, onRound) => {
    if (!Number.isFinite(value)) return String(value);
    const text = digits(value);
    if (typeof onRound === 'function' && Number(text) !== value) onRound();
    return fmtExportLatex(text);
  };
}

// Retain small nonzero parameters even at zero decimal places.
const decimalFormatters = Array.from({ length: 16 }, (_, places) => latexFormatter(value => {
  const magnitude = Math.abs(value);
  const result = value.toFixed(places);
  if (useExponent(magnitude) || (magnitude > 0 && Number(result) === 0)) {
    return value.toExponential(places);
  }
  return result;
}));

const threeSignificantFigures = latexFormatter(value => value.toPrecision(3));

/** Label a scalar or an ordered pair. An approximate setting does not
 * imply the computed output is close to the one at the printed value. */
export function equationSetting(symbol, value, format) {
  let relation = '=';
  const number = x => format(x, () => { relation = '\\approx '; });
  const text = Array.isArray(value) ? `(${value.map(number).join(',')})` : number(value);
  return `${symbol}${relation}${text}`;
}

export function equationNumberFormatter(precision) {
  if (precision === 'auto') return undefined;
  if (precision === 'full') return fmtExportLatex;
  if (precision === 'sig3') return threeSignificantFigures;
  if (!/^(?:[0-9]|1[0-5])$/.test(String(precision))) throw new TypeError('Invalid equation precision');
  return decimalFormatters[Number(precision)];
}

function formatEquationNumber(val, latex, compact) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return String(val);
  const trim = text => compact ? text.replace(/(\.[0-9]*?)0+$/, '$1').replace(/\.$/, '') : text;
  const magnitude = Math.abs(val);
  if (useExponent(magnitude)) {
    const [mantissa, exponent] = val.toExponential(2).split('e');
    // Group the complete number: callers also use it in inline denominators.
    return latex
      ? `\\left(${trim(mantissa)} \\times 10^{${Number(exponent)}}\\right)`
      : `${mantissa}e${Number(exponent)}`;
  }
  return trim(val.toFixed(2));
}

/**
 * Format a number with sign handling for equations.
 * Used for center offsets like (x - 3) or (x + 5).
 * @param {string} varName - Variable name (e.g., 'x')
 * @param {number} offset - Center offset value
 * @param {Function} format - Optional number formatter (for existing LaTeX precision)
 * @returns {string} Formatted expression like "x - 3" or "x + 5" or just "x" if offset is 0
 */
export function fmtWithOffset(varName, offset, format = fmt) {
  if (offset === 0) return varName;
  const sign = offset < 0 ? '+' : '-';
  const absVal = Math.abs(offset);
  return `${varName}${varName ? ' ' : ''}${sign} ${format(absVal)}`;
}

/**
 * Format amplitude prefix for equations.
 * Returns empty string if amplitude is 1, otherwise "A × " or "A \\cdot "
 * @param {number} amplitude - Amplitude value
 * @param {boolean} latex - Whether to use LaTeX formatting
 * @returns {string} Amplitude prefix or empty string
 */
export function fmtAmplitude(amplitude, latex = false) {
  if (amplitude === 1) return '';
  if (amplitude === -1) return latex ? '-' : '-';
  const mult = latex ? ' \\cdot ' : ' × ';
  return `${latex ? fmtLatex(amplitude) : fmt(amplitude)}${mult}`;
}


/** Literal metadata inside a LaTeX text block must not become TeX syntax. */
export function escapeLatexText(text) {
  const replacements = {
    '\\': '\\textbackslash{}', '{': '\\{', '}': '\\}', '%': '\\%', '&': '\\&',
    '#': '\\#', '_': '\\_', '$': '\\$', '^': '\\textasciicircum{}', '~': '\\textasciitilde{}',
  };
  return String(text).replace(/[\\{}%&#_$^~]/g, character => replacements[character]);
}
