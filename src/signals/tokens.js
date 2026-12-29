/**
 * Token constants for expression parsing and evaluation
 *
 * These tokens represent elements in the combineRule array:
 * - Operands (FUNCTION_TERM)
 * - Binary operators (ADD, SUBTRACT, MULTIPLY, DIVIDE, etc.)
 * - Unary operators (FFT, ABS, etc.)
 * - Parentheses (LEFT_PAREN, RIGHT_PAREN)
 * - Sentinel (END_OF_LIST)
 *
 * Token ranges:
 * - 0: Sentinel
 * - 1: Operand
 * - 2-7: Phase 2 operators (arithmetic + parentheses)
 * - 8-10: Phase 3+ binary signal operations
 * - 11-20: Phase 3+ unary signal operations
 */

// Sentinel value
export const END_OF_LIST = 0;

// Operand
export const FUNCTION_TERM = 1;

// Phase 2: Arithmetic operators (binary)
export const ADD = 2;
export const SUBTRACT = 3;
export const MULTIPLY = 4;
export const DIVIDE = 5;

// Phase 2: Parentheses
export const LEFT_PAREN = 6;
export const RIGHT_PAREN = 7;

// Phase 3+: Binary signal operations (2 operands)
export const CONVOLVE = 8;      // Convolution: f1 ⊛ f2
export const CORRELATE = 9;     // Correlation: f1 ⋆ f2 (order matters)
export const CROSS_CORRELATE = 10; // Cross-correlation

// Phase 3+: Unary signal operations (1 operand)
export const FFT = 11;          // Fast Fourier Transform
export const IFFT = 12;         // Inverse FFT
export const ABS = 13;          // Absolute value
export const CONJUGATE = 14;    // Complex conjugate
export const REAL_PART = 15;    // Extract real part
export const IMAG_PART = 16;    // Extract imaginary part
export const MAGNITUDE = 17;    // Magnitude
export const PHASE = 18;        // Phase
export const UNWRAP_PHASE = 19; // Phase unwrapping
export const NORMALIZE = 20;    // Normalize to max=1

/**
 * Check if token is a binary operator
 */
export function isBinaryOperator(token) {
  return (
    token === ADD ||
    token === SUBTRACT ||
    token === MULTIPLY ||
    token === DIVIDE ||
    token === CONVOLVE ||
    token === CORRELATE ||
    token === CROSS_CORRELATE
  );
}

/**
 * Check if token is a unary operator
 */
export function isUnaryOperator(token) {
  return (
    token === FFT ||
    token === IFFT ||
    token === ABS ||
    token === CONJUGATE ||
    token === REAL_PART ||
    token === IMAG_PART ||
    token === MAGNITUDE ||
    token === PHASE ||
    token === UNWRAP_PHASE ||
    token === NORMALIZE
  );
}

/**
 * Check if token is any operator (binary or unary)
 */
export function isOperator(token) {
  return isBinaryOperator(token) || isUnaryOperator(token);
}

/**
 * Check if token is a parenthesis
 */
export function isParenthesis(token) {
  return token === LEFT_PAREN || token === RIGHT_PAREN;
}

/**
 * Get token name for debugging/error messages
 */
export function getTokenName(token) {
  const names = {
    [END_OF_LIST]: 'END_OF_LIST',
    [FUNCTION_TERM]: 'FUNCTION_TERM',
    [ADD]: 'ADD',
    [SUBTRACT]: 'SUBTRACT',
    [MULTIPLY]: 'MULTIPLY',
    [DIVIDE]: 'DIVIDE',
    [LEFT_PAREN]: 'LEFT_PAREN',
    [RIGHT_PAREN]: 'RIGHT_PAREN',
    [CONVOLVE]: 'CONVOLVE',
    [CORRELATE]: 'CORRELATE',
    [CROSS_CORRELATE]: 'CROSS_CORRELATE',
    [FFT]: 'FFT',
    [IFFT]: 'IFFT',
    [ABS]: 'ABS',
    [CONJUGATE]: 'CONJUGATE',
    [REAL_PART]: 'REAL_PART',
    [IMAG_PART]: 'IMAG_PART',
    [MAGNITUDE]: 'MAGNITUDE',
    [PHASE]: 'PHASE',
    [UNWRAP_PHASE]: 'UNWRAP_PHASE',
    [NORMALIZE]: 'NORMALIZE',
  };
  return names[token] || `UNKNOWN(${token})`;
}

/**
 * Get operator symbol for display
 */
export function getOperatorSymbol(token) {
  const symbols = {
    [ADD]: '+',
    [SUBTRACT]: '-',
    [MULTIPLY]: '×',
    [DIVIDE]: '÷',
    [LEFT_PAREN]: '(',
    [RIGHT_PAREN]: ')',
    [CONVOLVE]: '⊛',
    [CORRELATE]: '⋆',
    [FFT]: 'FFT',
    [IFFT]: 'IFFT',
    [ABS]: 'abs',
    [CONJUGATE]: 'conj',
    [NORMALIZE]: 'norm',
  };
  return symbols[token] || getTokenName(token);
}
