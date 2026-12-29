import { ExpressionParser } from './ExpressionParser.js';
import { FUNCTION_TERM, ADD, SUBTRACT, MULTIPLY, DIVIDE, getTokenName } from './tokens.js';

// The shared parser also serves 1D signals and Operator. The 2D term
// editor can combine terms pointwise. Never drop other operators silently.
export function parseTermRule2D(rule, count) {
  if (ExpressionParser.isSingleTerm(rule, count)) return [FUNCTION_TERM];
  const postfix = ExpressionParser.parse(rule, count);
  for (const token of postfix) {
    if (token !== FUNCTION_TERM && token !== ADD && token !== SUBTRACT && token !== MULTIPLY && token !== DIVIDE) {
      throw new RangeError(`Use Operator 2D for ${getTokenName(token)}. Signal 2D combines terms with +, −, × and ÷.`);
    }
  }
  return postfix;
}

// A missing/empty channel is zero; syntax without operands is an editable draft.
// Live and saved 2D generation use this before allocating or changing textures.
export function validateSignalExpression(definition) {
  const terms = definition?.terms ?? [];
  const rule = definition?.combineRule ?? [];
  if (!terms.length && !rule.length) return;
  parseTermRule2D(rule, terms.length);
}
