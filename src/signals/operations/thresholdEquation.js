import { resolveThresholdParams } from './thresholdParameters.js';
import { fmtBoundaryLatex, fmtExactLatex } from '../equationFormatting.js';

export function thresholdCaptionValue(value, latex = false) {
  const rounded = value.toFixed(2);
  if (Number(rounded) === value && !rounded.includes('e')) return rounded;
  return latex ? fmtExactLatex(value) : String(value);
}

// An operand caption carries the test and the two possible outputs without
// substituting the preceding calculation into each branch of the cases.
export function thresholdCaption(input, params, dimensions, latex = false) {
  const { threshold, complexMode, absolute, invert, mode, outputHigh, outputLow } = resolveThresholdParams(params, dimensions);
  const magnitude = complexMode === 'magnitude';
  const value = magnitude ? '|z|' : absolute ? '|v|' : 'v';
  const number = latex ? fmtBoundaryLatex : String;
  const test = value + (invert ? ' < ' : latex ? ' \\geq ' : ' ≥ ') + number(threshold);
  const parts = magnitude ? 'magnitude' : 'by part';
  const pass = mode === 'tozero' ? (magnitude ? 'z' : 'v') : number(outputHigh);
  const fail = mode === 'tozero' ? '0' : number(outputLow);
  return latex
    ? `\\operatorname{Threshold}_{\\text{${parts}},\\,${test},\\,${pass}\\text{ or }${fail}}\\left(${input}\\right)`
    : `Threshold[${parts}, ${test}, ${pass} or ${fail}](${input})`;
}

export function thresholdCases(params, variable, fmt = fmtBoundaryLatex) {
  const { threshold, mode, complexMode, absolute, invert, outputHigh, outputLow } = params;
  const test = complexMode === 'magnitude' || absolute ? `\\lvert ${variable}\\rvert` : variable;
  const comparison = `${test} ${invert ? '<' : '\\geq'} ${fmt(threshold)}`;
  const high = mode === 'tozero' ? variable : fmt(outputHigh);
  const low = mode === 'tozero' ? '0' : fmt(outputLow);
  return `\\begin{cases}${high} & ${comparison} \\\\ ${low} & \\text{otherwise}\\end{cases}`;
}

export function thresholdLessonDefinition(params, dimensions = 1) {
  const resolved = resolveThresholdParams(params, dimensions);
  const variable = resolved.complexMode === 'magnitude' ? 'z' : 'v';
  return `T(${variable})=${thresholdCases(resolved, variable)}`;
}

/** The independent operator applies a scalar transfer function to BOTH parts. */
export function thresholdEquation(params, input = 'f', transferSymbol = 'T', fmt) {
  const magnitude = params.complexMode === 'magnitude';
  const cases = thresholdCases(params, magnitude ? input : 'v', fmt);
  return magnitude ? cases : `${transferSymbol}(\\Re(${input}))+\\imagunit ${transferSymbol}(\\Im(${input})),\\quad ${transferSymbol}(v)=${cases}`;
}
