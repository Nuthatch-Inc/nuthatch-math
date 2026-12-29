import { checkOptions } from '../validation.js';
import { ExpressionParser } from './ExpressionParser.js';
import { ExpressionEvaluator } from './ExpressionEvaluator.js';
import { ADD, SUBTRACT, MULTIPLY, DIVIDE, LEFT_PAREN, RIGHT_PAREN, FUNCTION_TERM } from './tokens.js';

const operators = new Map([
  ['+', ADD], ['-', SUBTRACT], ['*', MULTIPLY], ['/', DIVIDE], ['(', LEFT_PAREN], [')', RIGHT_PAREN],
]);

/** Pointwise arithmetic on equally sampled terms. Grid checks belong to each dimension. */
export function composeSamples(options, readTerm, checkGrid) {
  checkOptions(options, ['expression']);
  if (!Array.isArray(options.expression)) throw new TypeError('Supply an array of signals and operators.');
  const terms = [], tokens = [];
  for (const item of options.expression) {
    if (typeof item === 'string') {
      if (!operators.has(item)) throw new RangeError('Unsupported operator in expression: ' + item);
      tokens.push(operators.get(item));
    } else {
      const term = readTerm(item);
      terms.push(term);
      tokens.push(FUNCTION_TERM);
    }
  }
  const postfix = ExpressionParser.parse(tokens, terms.length);
  const grid = checkGrid(terms);
  const { real, imag } = ExpressionEvaluator.evaluateComplex(postfix, terms, terms[0].real.length);
  // Match the guarantees of a complex signal expression. A sampled zero
  // alone cannot establish whether a channel belongs to the original signal.
  const isRealOnly = terms.every(term => term.isRealOnly);
  const isImagOnly = terms.length === 1 && terms[0].isImagOnly;
  return {
    type: 'expression', mode: isRealOnly ? 'real' : isImagOnly ? 'imaginary' : 'complex',
    ...grid, real, imag, isRealOnly, isImagOnly,
  };
}
