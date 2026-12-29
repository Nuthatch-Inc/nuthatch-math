import { OperationBase } from './OperationBase.js';

// Use only for results sampled on the original input grid. An equal
// number of coefficients or lags alone does not establish a time axis.
export function copySampleGrid(input, output) {
  output.dimension = input.real.length;
  output.zeroCentered = input.zeroCentered ?? true;
  output.transformAxis = input.transformAxis;
  // Always overwrite this field, including when a reused slot loses its rate.
  output.recordingRate = input.recordingRate;
}

/**
 * UnaryOperation - Base class for operations that take one input signal
 *
 * Subclasses must implement:
 * - execute(input: DirectData): DirectData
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

export class UnaryOperation extends OperationBase {
  /**
   * Execute the operation on an input signal
   * @param {{ real: Float64Array, imag: Float64Array, zeroCentered?: boolean }} input - Input data
   * @returns {{ real: Float64Array, imag: Float64Array, dimension: number, zeroCentered: boolean, isRealOnly?: boolean }} Result data
   */
  execute(input) {
    throw new Error('UnaryOperation.execute() must be implemented by subclass');
  }

  /**
   * Execute the operation on direct data { real, imag }
   *
   * This is now just an alias for execute() since execute() works on direct data.
   * Kept for API compatibility.
   *
   * @param {{ real: Float64Array, imag: Float64Array }} input - Input data
   * @returns {{ real: Float64Array, imag: Float64Array, isRealOnly?: boolean }} Result data
   */
  executeDirect(input) {
    return this.execute(input);
  }

  /**
   * Execute the operation into pre-allocated output buffers (zero allocation).
   *
   * Subclasses must compute directly into the caller-owned destination.
   *
   * @param {{ real: Float64Array, imag: Float64Array }} input - Input data
   * @param {{ real: Float64Array, imag: Float64Array }} output - Pre-allocated output buffers
   * @returns {{ real: Float64Array, imag: Float64Array, isRealOnly: boolean }} Same as output with isRealOnly set
   */
  executeInto(input, output) {
    throw new Error('UnaryOperation.executeInto() must be implemented by subclass');
  }

  /**
   * Get a LaTeX equation string for this operation
   * @param {string} inputVar - Variable name for input (e.g., 'f')
   * @returns {string} LaTeX equation
   */
  getEquation(inputVar = 'f') {
    return `\\mathcal{O}\\{${inputVar}\\}`;
  }

  /**
   * Get metadata for this operation class
   * @returns {Object} Metadata including id, name, description, parameters
   */
  static getMetadata() {
    return {
      id: 'unary',
      name: 'Unary Operation',
      description: 'Base unary operation',
      category: 'General',
      parameters: [],
    };
  }
}
