import { OperationBase } from './OperationBase.js';

/**
 * BinaryOperation - Base class for operations that take two input signals
 *
 * Subclasses must implement:
 * - execute(inputA: DirectData, inputB: DirectData): DirectData
 * - static getMetadata(): { id, name, description, parameters }
 *
 * Direct Data Format:
 * {
 *   real: Float64Array,        // Real part
 *   imag: Float64Array,        // Imaginary part
 *   dimension: number,         // Array length
 *   zeroCentered: boolean,     // Whether indices center around 0
 *   isRealOnly?: boolean,      // Optimization hint
 * }
 */

export class BinaryOperation extends OperationBase {
  /**
   * Execute the operation on two input signals
   * @param {{ real: Float64Array, imag: Float64Array, zeroCentered?: boolean }} inputA - First input data
   * @param {{ real: Float64Array, imag: Float64Array, zeroCentered?: boolean }} inputB - Second input data
   * @returns {{ real: Float64Array, imag: Float64Array, dimension: number, zeroCentered: boolean, isRealOnly?: boolean }} Result data
   */
  execute(inputA, inputB) {
    throw new Error('BinaryOperation.execute() must be implemented by subclass');
  }

  /**
   * Execute the operation on direct data { real, imag }
   *
   * This is now just an alias for execute() since execute() works on direct data.
   * Kept for API compatibility.
   *
   * @param {{ real: Float64Array, imag: Float64Array }} inputA - First input data
   * @param {{ real: Float64Array, imag: Float64Array }} inputB - Second input data
   * @returns {{ real: Float64Array, imag: Float64Array, isRealOnly?: boolean }} Result data
   */
  executeDirect(inputA, inputB) {
    return this.execute(inputA, inputB);
  }

  /**
   * Execute the operation into pre-allocated output buffers (zero allocation).
   *
   * Subclasses must compute directly into the caller-owned destination.
   *
   * @param {{ real: Float64Array, imag: Float64Array }} inputA - First input data
   * @param {{ real: Float64Array, imag: Float64Array }} inputB - Second input data
   * @param {{ real: Float64Array, imag: Float64Array }} output - Pre-allocated output buffers
   * @returns {{ real: Float64Array, imag: Float64Array, isRealOnly: boolean }} Same as output with isRealOnly set
   */
  executeInto(inputA, inputB, output) {
    throw new Error('BinaryOperation.executeInto() must be implemented by subclass');
  }

  /**
   * Get a LaTeX equation string for this operation
   * @param {string} inputAVar - Variable name for first input (e.g., 'f')
   * @param {string} inputBVar - Variable name for second input (e.g., 'g')
   * @returns {string} LaTeX equation
   */
  getEquation(inputAVar = 'f', inputBVar = 'g') {
    return `${inputAVar} \\circ ${inputBVar}`;
  }

  /**
   * Get the operator symbol for display
   * @returns {string} Operator symbol (e.g., '+', '*', '∗')
   */
  getOperatorSymbol() {
    return '○';
  }

  /**
   * Get metadata for this operation class
   * @returns {Object} Metadata including id, name, description, parameters
   */
  static getMetadata() {
    return {
      id: 'binary',
      name: 'Binary Operation',
      description: 'Base binary operation',
      category: 'General',
      parameters: [],
    };
  }

  /**
   * Validate that two input signals are compatible
   * @param {Signal1D} inputA
   * @param {Signal1D} inputB
   * @throws {Error} if signals are incompatible
   */
  validateInputs(inputA, inputB) {
    if (inputA.dimension !== inputB.dimension) {
      throw new Error(`Signal dimensions must match: ${inputA.dimension} vs ${inputB.dimension}`);
    }
  }
}
