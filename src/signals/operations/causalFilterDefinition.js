import { fmtExactLatex } from '../equationFormatting.js';

// The leading denominator coefficient is fixed at one. A negative a1
// therefore feeds a positive fraction of the last output into the next one.
export const causalFilterDefaults = Object.freeze({ b0: 1, b1: 0, b2: 0, a1: -0.5, a2: 0 });
export const causalFilterSymbol = '\\operatorname{CF}';

// The selected plot can be much narrower than five full-precision values.
// Keep the operand and the two coefficient groups in its caption. Plain
// text and equation export still use the complete numerical expression.
export function causalFilterCaption(operand) {
  return `${causalFilterSymbol}_{b,a}\\left(${operand}\\right)`;
}

export function causalFilterEquation(operand, params = {}, latex = true) {
  const format = latex ? fmtExactLatex : String;
  const group = keys => keys.map(key => format(params[key] ?? causalFilterDefaults[key])).join(',');
  const b = group(['b0', 'b1', 'b2']), a = group(['a1', 'a2']);
  if (!latex) return `CausalFilter(${operand}, b=[${b}], a=[${a}])`;
  return `${causalFilterSymbol}_{b=(${b}),\\,a=(${a})}\\left(${operand}\\right)`;
}
