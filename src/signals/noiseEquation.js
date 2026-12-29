import { fmt, fmtCompactLatex, fmtExactLatex, fmtLatex } from './equationFormatting.js';

// Keep explicit export precision. In automatic displays, rounding a derived
// probability can make a random count look certain or imply a different mean.
function automatic(format) {
  return format === fmt || format === fmtCompactLatex || format === fmtLatex;
}

export function binomialProbability({ center, trials }, format = fmt) {
  const p = center / trials;
  if (!automatic(format) || Number(fmt(p)) === p) return format(p);
  return format === fmt ? `${center}/${trials}` : `\\frac{${fmtExactLatex(center)}}{${trials}}`;
}

export function uniformEndpoints({ center, width }, format = fmt) {
  const a = format(center - width), b = format(center + width);
  if (width > 0 && a === b && automatic(format)) {
    // Show the half-width explicitly when both endpoints round to one value.
    const exact = format === fmt ? String : fmtExactLatex;
    return `${exact(center)} - ${exact(width)}, ${exact(center)} + ${exact(width)}`;
  }
  return `${a}, ${b}`;
}

/** Distribution notation here denotes a sample stream, not a density function.
 * Subscripts 1/2 distinguish the independently seeded Cartesian components of
 * one noise term. Rayleigh and random-phase complex noise instead use a phasor. */
export function complexNoiseEquation(type, scalar, latex = false) {
  const unit = latex ? '\\imagunit' : '{{imaginaryUnit}}';
  if (type === 'random-phase' || type === 'rayleigh-noise' || type === 'poisson-process') {
    const phase = latex ? '\\mathcal{U}(-\\pi, \\pi)' : 'U(−π, π)';
    const phasor = latex ? `e^{${unit} \\cdot ${phase}}` : `exp(${unit} × ${phase})`;
    if (type === 'random-phase') return phasor;
    return latex ? `${scalar} \\cdot ${phasor}` : `${scalar} × ${phasor}`;
  }
  return latex
    ? `\\left(${scalar}\\right)_1 + ${unit} \\left(${scalar}\\right)_2`
    : `(${scalar})₁ + ${unit} (${scalar})₂`;
}

/** Scalar occupancy/angles/magnitudes need their own equation, rather than
 * projecting a different complex sample law. Independent of plot styling. */
export function hasDistinctComplexLaw(TermClass) {
  return TermClass.isNoise?.() || TermClass.hasDistinctComplexLaw === true;
}

/** Sample-distribution operand; rows give value/probability, not a density. */
export function saltPepperEquation(params, latex = false, formatNumber = fmtCompactLatex) {
  const { center, width, fraction } = params;
  const format = latex ? formatNumber : fmt;
  if (width === 0 || fraction === 0) return format(center);
  const exact = latex ? fmtExactLatex : String;
  const auto = automatic(format);
  // Rounding each default tail from .025 to .03 gives a total of 1.01.
  // Preserve the entered fraction and respect explicit export precision.
  const probability = p => auto && Number(fmt(p)) !== p ? exact(p) : format(p);
  const tail = probability(fraction / 2);
  const displayedCenterMass = Number(fmt(1 - fraction));
  const middle = auto && (displayedCenterMass === 1 || displayedCenterMass + fraction !== 1)
    ? `1 - ${exact(fraction)}` : format(1 - fraction);
  let values = [center - width, center, center + width].map(format);
  if (auto && new Set(values).size !== 3) {
    values = [`${exact(center)} - ${exact(width)}`, exact(center), `${exact(center)} + ${exact(width)}`];
  }
  const rows = [[values[0], tail], [values[1], middle], [values[2], tail]];
  if (!latex) return `Discrete(${rows.map(row => row.join(': ')).join(', ')})`;
  return `\\operatorname{Discrete}\\left(\\begin{array}{c|c}\\text{value}&\\text{probability}\\\\${rows.map(row => row.join('&')).join('\\\\')}\\end{array}\\right)`;
}
