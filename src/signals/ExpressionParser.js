/**
 * Expression Parser using Dijkstra's Shunting Yard Algorithm
 *
 * Converts infix notation to postfix (Reverse Polish Notation) for efficient evaluation.
 * Handles operator precedence, parentheses, and error detection.
 *
 * Based on Java SignalShow implementation (CombineTermsRule.java)
 *
 * @see docs/SHUNTING_YARD_RESEARCH.md
 * @see docs/EXPRESSION_DATA_STRUCTURE_DESIGN.md
 */

import {
  END_OF_LIST,
  FUNCTION_TERM,
  ADD,
  SUBTRACT,
  MULTIPLY,
  DIVIDE,
  LEFT_PAREN,
  RIGHT_PAREN,
  CONVOLVE,
  CORRELATE,
  FFT,
  IFFT,
  ABS,
  CONJUGATE,
  NORMALIZE,
  isBinaryOperator,
  isUnaryOperator,
  getTokenName,
} from './tokens.js';

/**
 * Parse error thrown during infix validation or conversion
 */
export class ParseError extends Error {
  constructor(message, position = -1) {
    super(message);
    this.name = 'ParseError';
    this.position = position;
  }
}

/**
 * Expression Parser class
 */
export class ExpressionParser {
  /**
   * Priority tables for Shunting Yard algorithm
   *
   * Input priority: Used when reading token from infix expression
   * Stack priority: Used when token is already on the stack
   *
   * Key insight: LEFT_PAREN has high input priority (4) but low stack priority (0)
   * This ensures operators inside parentheses are popped before the '(' itself.
   */
  static inputPriority = {
    [END_OF_LIST]: -1,
    [FUNCTION_TERM]: 4,    // Operand - always pushed
    [ADD]: 1,              // Lowest precedence
    [SUBTRACT]: 1,
    [MULTIPLY]: 2,         // Higher than add/subtract
    [DIVIDE]: 2,
    [LEFT_PAREN]: 4,       // High input, low stack
    [RIGHT_PAREN]: 0,      // Low input (triggers pop)
    // Phase 3+ extensions
    [CONVOLVE]: 3,         // Higher than multiply
    [CORRELATE]: 3,
    [FFT]: 4,              // Unary operators - highest
    [IFFT]: 4,
    [ABS]: 4,
    [CONJUGATE]: 4,
    [NORMALIZE]: 4,
  };

  static stackPriority = {
    [END_OF_LIST]: -1,
    [FUNCTION_TERM]: 4,
    [ADD]: 1,
    [SUBTRACT]: 1,
    [MULTIPLY]: 2,
    [DIVIDE]: 2,
    [LEFT_PAREN]: 0,       // Low on stack (waits for right paren)
    [RIGHT_PAREN]: 4,      // High when matched
    // Phase 3+ extensions
    [CONVOLVE]: 3,
    [CORRELATE]: 3,
    [FFT]: 4,
    [IFFT]: 4,
    [ABS]: 4,
    [CONJUGATE]: 4,
    [NORMALIZE]: 4,
  };

  /**
   * Get input priority for a token
   */
  static getInputPriority(token) {
    return this.inputPriority[token] ?? -1;
  }

  /**
   * Get stack priority for a token
   */
  static getStackPriority(token) {
    return this.stackPriority[token] ?? -1;
  }

  /**
   * Validate infix expression before conversion
   *
   * @param {number[]} infixTokens - Array of token IDs
   * @param {number} [expectedTermCount] Number of supplied term definitions
   * @throws {ParseError} If expression is invalid
   */
  static validate(infixTokens, expectedTermCount) {
    if (!infixTokens || infixTokens.length === 0) {
      throw new ParseError('Expression cannot be empty');
    }

    // Check for balanced parentheses
    let parenDepth = 0;
    for (let i = 0; i < infixTokens.length; i++) {
      const token = infixTokens[i];

      if (token === LEFT_PAREN) {
        parenDepth++;
      } else if (token === RIGHT_PAREN) {
        parenDepth--;
        if (parenDepth < 0) {
          throw new ParseError(`Unmatched ')' at position ${i}`, i);
        }
      }
    }

    if (parenDepth > 0) {
      throw new ParseError('Unmatched opening parenthesis');
    }

    // Balanced brackets are not sufficient: f(+g) and f() must not be
    // silently interpreted as f+g and f. Track whether the next token must
    // supply an operand, including independently inside every group.
    let needsOperand = true;
    let termCount = 0;
    for (let i = 0; i < infixTokens.length; i++) {
      const token = infixTokens[i];
      // Older model API rules can carry a trailing internal sentinel.
      if (token === END_OF_LIST && i === infixTokens.length - 1) continue;
      if (this.getInputPriority(token) === -1) {
        throw new ParseError(`Invalid token ${getTokenName(token)} at position ${i}`, i);
      }
      if (token === FUNCTION_TERM || token === LEFT_PAREN) {
        if (!needsOperand) throw new ParseError(`Missing operator at position ${i}`, i);
        if (token === FUNCTION_TERM) termCount++;
        needsOperand = token !== FUNCTION_TERM;
      } else if (token === RIGHT_PAREN) {
        if (needsOperand) throw new ParseError(`Missing operand before ')' at position ${i}`, i);
      } else if (isBinaryOperator(token)) {
        if (needsOperand) throw new ParseError(`Missing operand at position ${i}`, i);
        needsOperand = true;
      }
      // Unary tokens may be prefix or postfix in the retained model API.
      // Neither consumes a missing operand nor requires another one afterward.
    }
    if (needsOperand) throw new ParseError('Expression is missing its final operand');
    if (expectedTermCount !== undefined && termCount !== expectedTermCount) {
      throw new ParseError(`Expression has ${termCount} terms, expected ${expectedTermCount}`);
    }
  }

  /**
   * Convert a validated infix expression to postfix. Operands go directly to
   * the output; a closing parenthesis pops only its matching group. Keeping
   * brackets off the output prevents redundant groups from changing precedence.
   * @param {number[]} infixTokens
   * @param {number} [expectedTermCount] Number of supplied term definitions
   * @returns {number[]}
   * @throws {ParseError}
   */
  static infixToPostfix(infixTokens, expectedTermCount) {
    this.validate(infixTokens, expectedTermCount);
    const postfix = [];
    const stack = [];
    let operandComplete = false;
    for (const token of infixTokens) {
      if (token === END_OF_LIST) continue;
      if (token === FUNCTION_TERM) {
        postfix.push(token);
        operandComplete = true;
      } else if (isUnaryOperator(token)) {
        // Prefix unary operators nest right-to-left: ABS(CONJUGATE(f)).
        // The retained model API also accepts f ABS as a postfix unary form.
        if (operandComplete) postfix.push(token);
        else stack.push(token);
      } else if (token === LEFT_PAREN) {
        stack.push(token);
        operandComplete = false;
      } else if (token === RIGHT_PAREN) {
        while (stack[stack.length - 1] !== LEFT_PAREN) postfix.push(stack.pop());
        stack.pop();
        if (isUnaryOperator(stack[stack.length - 1])) postfix.push(stack.pop());
        operandComplete = true;
      } else {
        while (stack.length && stack[stack.length - 1] !== LEFT_PAREN &&
          this.getStackPriority(stack[stack.length - 1]) >= this.getInputPriority(token)) {
          postfix.push(stack.pop());
        }
        stack.push(token);
        operandComplete = false;
      }
    }
    while (stack.length) postfix.push(stack.pop());
    return postfix;
  }

  /**
   * Validate postfix expression structure
   *
   * Uses stack depth simulation to verify correct operator/operand balance
   *
   * @param {number[]} postfixTokens - Postfix token array
   * @throws {ParseError} If postfix structure is invalid
   */
  static validatePostfix(postfixTokens) {
    let stackDepth = 0;

    for (let i = 0; i < postfixTokens.length; i++) {
      const token = postfixTokens[i];

      if (token === FUNCTION_TERM) {
        stackDepth++; // Push operand
      } else if (isBinaryOperator(token)) {
        if (stackDepth < 2) {
          throw new ParseError(`Not enough operands for binary operator ${getTokenName(token)} at token ${i}`, i);
        }
        stackDepth--; // Pop 2, push 1 = net -1
      } else if (isUnaryOperator(token)) {
        if (stackDepth < 1) {
          throw new ParseError(`Not enough operands for unary operator ${getTokenName(token)} at token ${i}`, i);
        }
        // Pop 1, push 1 = net 0
      }
    }

    // Must end with exactly 1 item on stack
    if (stackDepth !== 1) {
      throw new ParseError(`Invalid expression: stack depth is ${stackDepth}, expected 1`);
    }
  }

  /**
   * Parse infix to postfix with full validation
   *
   * @param {number[]} infixTokens - Infix token array
   * @param {number} [expectedTermCount] Number of supplied term definitions
   * @returns {number[]} Postfix token array
   * @throws {ParseError} If expression is invalid
   */
  static parse(infixTokens, expectedTermCount) {
    const postfix = this.infixToPostfix(infixTokens, expectedTermCount);
    this.validatePostfix(postfix);
    return postfix;
  }

  /** Allocation-free fast path only for an actual single-term expression. */
  static isSingleTerm(infixTokens, termCount) {
    // Omitted rules are the documented single-term generator shorthand.
    // An explicitly supplied incomplete rule must still go through validation.
    return termCount === 1 && (infixTokens == null ||
      (infixTokens.length === 1 && infixTokens[0] === FUNCTION_TERM));
  }

  /**
   * Get default combineRule (single term)
   *
   * @returns {number[]} Single FUNCTION_TERM token
   */
  static getDefaultRule() {
    return [FUNCTION_TERM];
  }

  /**
   * Check if combineRule is legacy format (Phase 1)
   *
   * Legacy files only have tokens 0, 1, 2 (END_OF_LIST, FUNCTION_TERM, ADD)
   *
   * @param {number[]} combineRule - CombineRule array
   * @returns {boolean} True if legacy format
   */
  static isLegacyFormat(combineRule) {
    if (!combineRule || combineRule.length === 0) return false;
    return combineRule.every((token) => token <= ADD);
  }
}
