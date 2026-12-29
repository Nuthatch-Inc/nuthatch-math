/**
 * Expression Evaluator for postfix (RPN) expressions
 *
 * Evaluates postfix token arrays using stack-based algorithm.
 * Applies operators element-wise on signal arrays.
 *
 * Based on Java SignalShow implementation (CombineTermsRule.java)
 *
 * @see docs/SHUNTING_YARD_RESEARCH.md
 * @see docs/EXPRESSION_DATA_STRUCTURE_DESIGN.md
 */

import { normalizeComplexInto } from './operations/normalizationDivisors.js';
import {
  FUNCTION_TERM,
  ADD,
  SUBTRACT,
  MULTIPLY,
  DIVIDE,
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

// The sample arrays are private to a destination. Plan their lifetimes once
// for a postfix expression. A term always belongs to the caller, and a
// temporary can be reused only after its consuming operation has finished.
const realScratch = new WeakMap();
const complexScratch = new WeakMap();

function expressionScratch(destination, tokens, complex) {
  const cache = complex ? complexScratch : realScratch;
  const previous = cache.get(destination);
  if (previous?.tokens.length === tokens.length &&
      previous.tokens.every((token, i) => token === tokens[i])) return previous.targets;

  const buffers = previous?.buffers ?? [];
  const targets = [], stack = [], available = [];
  const Type = destination.constructor;
  let count = 0;
  const consume = () => {
    const buffer = stack.pop();
    if (buffer) available.push(buffer);
  };
  // The last operator always writes the caller's output directly.
  for (let i = 0; i < tokens.length - 1; i++) {
    const token = tokens[i];
    if (token === FUNCTION_TERM) {
      stack.push(null);
      continue;
    }
    // Choose the destination before retiring either operand. This also
    // protects the left branch while a nested right branch is evaluated.
    let buffer = available.pop();
    if (!buffer) {
      buffer = buffers[count++] ??= complex
        ? { real: new Type(destination.length), imag: new Type(destination.length) }
        : new Type(destination.length);
    }
    consume();
    if (isBinaryOperator(token)) consume();
    stack.push(buffer);
    targets[i] = buffer;
  }
  buffers.length = count;
  cache.set(destination, { tokens: Array.from(tokens), targets, buffers });
  return targets;
}

/**
 * Evaluation error thrown during postfix execution
 */
export class EvaluationError extends Error {
  constructor(message, tokenIndex = -1) {
    super(message);
    this.name = 'EvaluationError';
    this.tokenIndex = tokenIndex;
  }
}

/**
 * Expression Evaluator class
 */
export class ExpressionEvaluator {
  /**
   * Evaluate postfix expression with signal arrays
   *
   * Algorithm:
   * 1. Initialize empty stack
   * 2. For each token in postfix:
   *    - If FUNCTION_TERM: push corresponding signal array
   *    - If binary operator: pop 2, apply operator, push result
   *    - If unary operator: pop 1, apply operator, push result
   * 3. Stack should have exactly 1 result
   *
   * @param {number[]} postfixTokens - Postfix token array
   * @param {Float64Array[]} termSignals - Array of signal arrays (one per term)
   * @param {number} dimension - Signal dimension
   * @returns {Float64Array} Result signal
   * @throws {EvaluationError} If evaluation fails
   */
  static evaluate(postfixTokens, termSignals, dimension) {
    const result = new Float64Array(dimension);
    this.evaluateInto(postfixTokens, termSignals, result);
    return result;
  }


  /**
   * Evaluate postfix expression into a pre-allocated output buffer
   *
   * Private scratch is associated weakly with outputBuffer and reused at a fixed
   * expression shape. Only simultaneously live operands require distinct arrays.
   *
   * @param {number[]} postfixTokens - Postfix token array
   * @param {Float64Array[]} termSignals - Array of signal arrays (one per term)
   * @param {Float64Array} outputBuffer - Pre-allocated output buffer
   * @throws {EvaluationError} If evaluation fails
   */
  static evaluateInto(postfixTokens, termSignals, outputBuffer) {
    const dimension = outputBuffer.length;

    if (!postfixTokens || postfixTokens.length === 0) {
      outputBuffer.fill(0);
      return;
    }

    // Stack holds references to buffers (either termSignals or scratch buffers)
    const stack = [];
    let termIndex = 0;

    const scratchBuffers = expressionScratch(outputBuffer, postfixTokens, false);

    // Process each token
    for (let i = 0; i < postfixTokens.length; i++) {
      const token = postfixTokens[i];

      if (token === FUNCTION_TERM) {
        // Push operand (reference to term signal - no copy needed)
        if (termIndex >= termSignals.length) {
          throw new EvaluationError(
            `Term index ${termIndex} out of bounds (have ${termSignals.length} terms)`,
            i
          );
        }
        stack.push(termSignals[termIndex]);
        termIndex++;
      } else if (isBinaryOperator(token)) {
        // Pop 2 operands, apply binary operator
        if (stack.length < 2) {
          throw new EvaluationError(
            `Not enough operands for binary operator ${getTokenName(token)}`,
            i
          );
        }

        const operand2 = stack.pop();
        const operand1 = stack.pop();

        // Use output buffer for final operation, scratch buffer for intermediates
        const isLastOperation = (i === postfixTokens.length - 1);
        const resultBuffer = isLastOperation ? outputBuffer : scratchBuffers[i];

        this.applyBinaryOperatorInto(operand1, operand2, token, resultBuffer);
        stack.push(resultBuffer);
      } else if (isUnaryOperator(token)) {
        // Pop 1 operand, apply unary operator
        if (stack.length < 1) {
          throw new EvaluationError(
            `Not enough operands for unary operator ${getTokenName(token)}`,
            i
          );
        }

        const operand = stack.pop();

        const isLastOperation = (i === postfixTokens.length - 1);
        const resultBuffer = isLastOperation ? outputBuffer : scratchBuffers[i];

        this.applyUnaryOperatorInto(operand, token, resultBuffer);
        stack.push(resultBuffer);
      } else {
        throw new EvaluationError(`Unknown token ${getTokenName(token)}`, i);
      }
    }

    // Validate stack has exactly 1 result
    if (stack.length === 0) {
      throw new EvaluationError('Empty stack after evaluateInto');
    }

    if (stack.length > 1) {
      throw new EvaluationError(
        `Too many operands remaining (stack depth: ${stack.length})`
      );
    }

    // If final result is not already in outputBuffer, copy it
    const finalResult = stack[0];
    if (finalResult.length !== dimension) throw new EvaluationError('Result dimension does not match destination');
    if (finalResult !== outputBuffer) {
      outputBuffer.set(finalResult);
    }
  }

  /**
   * Apply binary operator element-wise
   *
   * @param {Float64Array} a - First operand
   * @param {Float64Array} b - Second operand
   * @param {number} operator - Operator token
   * @param {number} dimension - Signal dimension
   * @returns {Float64Array} Result
   */
  static applyBinaryOperator(a, b, operator, dimension) {
    const result = new Float64Array(dimension);
    this.applyBinaryOperatorInto(a, b, operator, result);
    return result;
  }


  /**
   * Apply unary operator to signal array
   *
   * @param {Float64Array} operand - Input signal
   * @param {number} operator - Operator token
   * @param {number} dimension - Signal dimension
   * @returns {Float64Array} Result
   */
  static applyUnaryOperator(operand, operator, dimension) {
    const result = new Float64Array(dimension);
    this.applyUnaryOperatorInto(operand, operator, result);
    return result;
  }


  /**
   * Apply binary operator element-wise into a pre-allocated buffer
   *
   * @param {Float64Array} a - First operand
   * @param {Float64Array} b - Second operand
   * @param {number} operator - Operator token
   * @param {Float64Array} outputBuffer - Pre-allocated output buffer
   */
  static applyBinaryOperatorInto(a, b, operator, outputBuffer) {
    const dimension = outputBuffer.length;

    switch (operator) {
      case ADD:
        for (let i = 0; i < dimension; i++) {
          outputBuffer[i] = a[i] + b[i];
        }
        break;

      case SUBTRACT:
        for (let i = 0; i < dimension; i++) {
          outputBuffer[i] = a[i] - b[i];
        }
        break;

      case MULTIPLY:
        for (let i = 0; i < dimension; i++) {
          outputBuffer[i] = a[i] * b[i];
        }
        break;

      case DIVIDE:
        for (let i = 0; i < dimension; i++) {
          if (b[i] === 0) {
            outputBuffer[i] = 0;
          } else {
            outputBuffer[i] = a[i] / b[i];
          }
        }
        break;

      case CONVOLVE:
        throw new EvaluationError('CONVOLVE operator not yet implemented');

      case CORRELATE:
        throw new EvaluationError('CORRELATE operator not yet implemented');

      default:
        throw new EvaluationError(`Unknown binary operator ${getTokenName(operator)}`);
    }
  }

  /**
   * Apply unary operator into a pre-allocated buffer
   *
   * @param {Float64Array} operand - Input signal
   * @param {number} operator - Operator token
   * @param {Float64Array} outputBuffer - Pre-allocated output buffer
   */
  static applyUnaryOperatorInto(operand, operator, outputBuffer) {
    const dimension = outputBuffer.length;

    switch (operator) {
      case FFT:
        throw new EvaluationError('FFT operator not yet implemented');

      case IFFT:
        throw new EvaluationError('IFFT operator not yet implemented');

      case ABS:
        for (let i = 0; i < dimension; i++) {
          outputBuffer[i] = Math.abs(operand[i]);
        }
        break;

      case CONJUGATE:
        throw new EvaluationError('CONJUGATE operator not yet implemented');

      case NORMALIZE:
        let maxAbs = 0;
        for (let i = 0; i < dimension; i++) {
          const abs = Math.abs(operand[i]);
          if (abs > maxAbs) maxAbs = abs;
        }

        if (maxAbs > 0) {
          for (let i = 0; i < dimension; i++) {
            outputBuffer[i] = operand[i] / maxAbs;
          }
        } else {
          outputBuffer.fill(0);
        }
        break;

      default:
        throw new EvaluationError(`Unknown unary operator ${getTokenName(operator)}`);
    }
  }

  /**
   * Check if division by zero would occur
   *
   * @param {Float64Array} denominator - Denominator signal
   * @returns {boolean} True if any values are zero
   */
  static hasDivisionByZero(denominator) {
    for (let i = 0; i < denominator.length; i++) {
      if (denominator[i] === 0) {
        return true;
      }
    }
    return false;
  }

  /**
   * Create zero signal of given dimension
   *
   * @param {number} dimension - Signal dimension
   * @returns {Float64Array} Zero-filled array
   */
  static createZeroSignal(dimension) {
    return new Float64Array(dimension);
  }

  /**
   * Evaluate postfix expression with complex signal arrays
   *
   * Each signal is represented as { real: Float64Array, imag: Float64Array }.
   * Operators are applied element-wise using complex arithmetic.
   *
   * Complex arithmetic rules:
   * - Addition: (a+bi) + (c+di) = (a+c) + (b+d)i
   * - Subtraction: (a+bi) - (c+di) = (a-c) + (b-d)i
   * - Multiplication: (a+bi)(c+di) = (ac-bd) + (ad+bc)i
   * - Division: (a+bi)/(c+di) = [(ac+bd) + (bc-ad)i] / (c²+d²)
   *
   * @param {number[]} postfixTokens - Postfix token array
   * @param {{real: Float64Array, imag: Float64Array}[]} termSignals - Array of complex signal objects
   * @param {number} dimension - Signal dimension
   * @returns {{real: Float64Array, imag: Float64Array}} Result complex signal
   * @throws {EvaluationError} If evaluation fails
   */
  static evaluateComplex(postfixTokens, termSignals, dimension) {
    const result = this.createZeroComplexSignal(dimension);
    this.evaluateComplexInto(postfixTokens, termSignals, dimension, result);
    return result;
  }


  /**
   * Apply binary operator element-wise with complex arithmetic
   *
   * @param {{real: Float64Array, imag: Float64Array}} a - First operand
   * @param {{real: Float64Array, imag: Float64Array}} b - Second operand
   * @param {number} operator - Operator token
   * @param {number} dimension - Signal dimension
   * @returns {{real: Float64Array, imag: Float64Array}} Result
   */
  static applyComplexBinaryOperator(a, b, operator, dimension) {
    const result = this.createZeroComplexSignal(dimension);
    this.applyComplexBinaryOperatorInto(a, b, operator, result);
    return result;
  }


  /**
   * Apply unary operator to complex signal array
   *
   * @param {{real: Float64Array, imag: Float64Array}} operand - Input complex signal
   * @param {number} operator - Operator token
   * @param {number} dimension - Signal dimension
   * @returns {{real: Float64Array, imag: Float64Array}} Result
   */
  static applyComplexUnaryOperator(operand, operator, dimension) {
    const result = this.createZeroComplexSignal(dimension);
    this.applyComplexUnaryOperatorInto(operand, operator, result);
    return result;
  }


  /**
   * Create zero complex signal of given dimension
   *
   * @param {number} dimension - Signal dimension
   * @returns {{real: Float64Array, imag: Float64Array}} Zero-filled complex signal
   */
  static createZeroComplexSignal(dimension) {
    return {
      real: new Float64Array(dimension),
      imag: new Float64Array(dimension)
    };
  }

  /**
   * Apply binary operator element-wise into pre-allocated output buffers
   * This avoids allocation during evaluation.
   *
   * @param {{real: Float64Array, imag: Float64Array}} a - First operand
   * @param {{real: Float64Array, imag: Float64Array}} b - Second operand
   * @param {number} operator - Operator token
   * @param {{real: Float64Array, imag: Float64Array}} output - Pre-allocated output buffers
   */
  static applyComplexBinaryOperatorInto(a, b, operator, output) {
    const dimension = output.real.length;

    switch (operator) {
      case ADD:
        for (let i = 0; i < dimension; i++) {
          output.real[i] = a.real[i] + b.real[i];
          output.imag[i] = a.imag[i] + b.imag[i];
        }
        break;

      case SUBTRACT:
        for (let i = 0; i < dimension; i++) {
          output.real[i] = a.real[i] - b.real[i];
          output.imag[i] = a.imag[i] - b.imag[i];
        }
        break;

      case MULTIPLY:
        for (let i = 0; i < dimension; i++) {
          const ar = a.real[i], ai = a.imag[i];
          const br = b.real[i], bi = b.imag[i];
          output.real[i] = ar * br - ai * bi;
          output.imag[i] = ar * bi + ai * br;
        }
        break;

      case DIVIDE:
        for (let i = 0; i < dimension; i++) {
          const ar = a.real[i], ai = a.imag[i];
          const br = b.real[i], bi = b.imag[i];
          const scale = Math.max(Math.abs(br), Math.abs(bi));
          if (scale === 0) {
            output.real[i] = 0;
            output.imag[i] = 0;
          } else {
            // Normalize before squaring so a nonzero Gaussian tail does not
            // underflow into zero, and large finite components do not overflow.
            const r = br / scale, im = bi / scale;
            const denom = r * r + im * im;
            const wr = r / denom, wi = im / denom;
            if (scale < 1) {
              // Combine before dividing: cancellation can keep the answer finite.
              output.real[i] = (ar * wr + ai * wi) / scale;
              output.imag[i] = (ai * wr - ar * wi) / scale;
            } else {
              // Weight before addition to avoid overflowing a finite mean.
              const nr = ar / scale, ni = ai / scale;
              output.real[i] = nr * wr + ni * wi;
              output.imag[i] = ni * wr - nr * wi;
            }
          }
        }
        break;

      case CONVOLVE:
        throw new EvaluationError('CONVOLVE operator not yet implemented for complex signals');

      case CORRELATE:
        throw new EvaluationError('CORRELATE operator not yet implemented for complex signals');

      default:
        throw new EvaluationError(`Unknown binary operator ${getTokenName(operator)}`);
    }
  }

  /**
   * Apply unary operator into pre-allocated output buffers
   *
   * @param {{real: Float64Array, imag: Float64Array}} operand - Input complex signal
   * @param {number} operator - Operator token
   * @param {{real: Float64Array, imag: Float64Array}} output - Pre-allocated output buffers
   */
  static applyComplexUnaryOperatorInto(operand, operator, output) {
    const dimension = output.real.length;

    switch (operator) {
      case FFT:
        throw new EvaluationError('FFT operator not yet implemented for complex signals');

      case IFFT:
        throw new EvaluationError('IFFT operator not yet implemented for complex signals');

      case ABS:
        for (let i = 0; i < dimension; i++) {
          const ar = operand.real[i];
          const ai = operand.imag[i];
          output.real[i] = Math.hypot(ar, ai);
          output.imag[i] = 0;
        }
        break;

      case CONJUGATE:
        for (let i = 0; i < dimension; i++) {
          output.real[i] = operand.real[i];
          output.imag[i] = -operand.imag[i];
        }
        break;

      case NORMALIZE: {
        const { real, imag } = operand;
        // Nonfinite results can be authored (for example log(0)). Keep the
        // expression's existing handling for those rows and its zero-only case.
        let largestComponent = 0;
        for (let i = 0; i < dimension; i++) {
          largestComponent = Math.max(largestComponent, Math.abs(real[i]), Math.abs(imag[i]));
          if (!Number.isFinite(largestComponent)) break;
        }
        if (largestComponent === 0) {
          output.real.fill(0);
          output.imag.fill(0);
        } else if (Number.isFinite(largestComponent)) {
          normalizeComplexInto(real, imag, output.real, output.imag, 'peak', dimension);
        } else {
          let peak = 0;
          for (let i = 0; i < dimension; i++) {
            if (Number.isNaN(real[i]) || Number.isNaN(imag[i])) continue;
            const magnitude = Math.hypot(real[i], imag[i]);
            if (magnitude > peak) peak = magnitude;
          }
          for (let i = 0; i < dimension; i++) {
            output.real[i] = peak > 0 ? real[i] / peak : 0;
            output.imag[i] = peak > 0 ? imag[i] / peak : 0;
          }
        }
        break;
      }

      default:
        throw new EvaluationError(`Unknown unary operator ${getTokenName(operator)}`);
    }
  }

  /**
   * Evaluate postfix expression with complex signal arrays, writing directly to output buffers.
   * Private scratch follows the output real-channel lifetime. The final
   * operator writes outputBuffers while independent branches stay separate.
   *
   * @param {number[]} postfixTokens - Postfix token array
   * @param {{real: Float64Array, imag: Float64Array}[]} termSignals - Array of complex signal objects
   * @param {number} dimension - Signal dimension
   * @param {{real: Float64Array, imag: Float64Array}} outputBuffers - Pre-allocated output buffers
   * @throws {EvaluationError} If evaluation fails
   */
  static evaluateComplexInto(postfixTokens, termSignals, dimension, outputBuffers) {
    if (!postfixTokens || postfixTokens.length === 0) {
      outputBuffers.real.fill(0);
      outputBuffers.imag.fill(0);
      return;
    }

    const scratch = expressionScratch(outputBuffers.real, postfixTokens, true);
    const stack = [];
    let termIndex = 0;

    for (let i = 0; i < postfixTokens.length; i++) {
      const token = postfixTokens[i];

      if (token === FUNCTION_TERM) {
        if (termIndex >= termSignals.length) {
          throw new EvaluationError(
            `Term index ${termIndex} out of bounds (have ${termSignals.length} terms)`,
            i
          );
        }
        // Push term signal directly - no copy needed for input terms
        stack.push(termSignals[termIndex]);
        termIndex++;
      } else if (isBinaryOperator(token)) {
        if (stack.length < 2) {
          throw new EvaluationError(
            `Not enough operands for binary operator ${getTokenName(token)}`,
            i
          );
        }

        const operand2 = stack.pop();
        const operand1 = stack.pop();

        const resultBuffer = i === postfixTokens.length - 1 ? outputBuffers : scratch[i];
        this.applyComplexBinaryOperatorInto(operand1, operand2, token, resultBuffer);
        stack.push(resultBuffer);
      } else if (isUnaryOperator(token)) {
        if (stack.length < 1) {
          throw new EvaluationError(
            `Not enough operands for unary operator ${getTokenName(token)}`,
            i
          );
        }

        const operand = stack.pop();

        const resultBuffer = i === postfixTokens.length - 1 ? outputBuffers : scratch[i];
        this.applyComplexUnaryOperatorInto(operand, token, resultBuffer);
        stack.push(resultBuffer);
      } else {
        throw new EvaluationError(`Unknown token ${getTokenName(token)}`, i);
      }
    }

    if (stack.length === 0) {
      throw new EvaluationError('Empty stack after evaluation');
    }

    if (stack.length > 1) {
      throw new EvaluationError(
        `Too many operands remaining (stack depth: ${stack.length})`
      );
    }

    // Only a bare term still needs to be copied to the output.
    const result = stack[0];
    if (result.real !== outputBuffers.real) outputBuffers.real.set(result.real);
    if (result.imag !== outputBuffers.imag) outputBuffers.imag.set(result.imag);
  }
}
