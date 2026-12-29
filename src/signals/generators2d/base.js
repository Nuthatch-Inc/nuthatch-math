/**
 * Base class for 2D function terms
 *
 * FunctionTerm2D generates 2D signal data given x and y coordinates.
 * All coordinates are in raster order (row-major, top-left origin).
 */
export class FunctionTerm2D {
  constructor(type, params = {}) {
    this.type = type;
    this.params = params;
  }

  /**
   * Generate function values at given (x, y) coordinates
   * @param {Float64Array} xIndices - Array of x-values
   * @param {Float64Array} yIndices - Array of y-values
   * @param {number} dimX - Width of the output
   * @param {number} dimY - Height of the output
   * @param {boolean} zeroCentered - Whether coordinates are centered at origin
   * @returns {Float64Array} - Array of output values (length = dimX * dimY)
   */
  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    throw new Error('generate() must be implemented by subclass');
  }

  /**
   * Generate complex function values at given (x, y) coordinates
   * For terms that produce complex output directly
   * @param {Float64Array} xIndices - Array of x-values
   * @param {Float64Array} yIndices - Array of y-values
   * @param {number} dimX - Width of the output
   * @param {number} dimY - Height of the output
   * @param {boolean} zeroCentered - Whether coordinates are centered at origin
   * @returns {{real: Float64Array, imag: Float64Array}}
   */
  generateComplex(xIndices, yIndices, dimX, dimY, zeroCentered) {
    // Default implementation: real-valued output, zero imaginary
    const real = this.generate(xIndices, yIndices, dimX, dimY, zeroCentered);
    const imag = new Float64Array(real.length);
    return { real, imag };
  }

  /**
   * Get display name for this term
   * @returns {string}
   */
  getDisplayName() {
    return this.type;
  }

  /**
   * Get equation string (for editing mode, human readable)
   * @param {string[]} variables - Variable names (e.g., ['x', 'y'])
   * @returns {string}
   */
  getEquation(variables = ['x', 'y']) {
    return this.getDisplayName();
  }

  /**
   * Get LaTeX equation string (for display mode)
   * @param {string[]} variables - Variable names (e.g., ['x', 'y'])
   * @returns {string}
   */
  getLatexEquation(variables = ['x', 'y']) {
    const eq = this.getEquation(variables);
    return `\\text{${eq.replace(/[\\{}$%&_^~#]/g, '\\$&')}}`;
  }

  /**
   * Get the analytical min/max range of this function.
   * Default implementation scans data (expensive). Override with analytical formula when possible.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    // Default: return null to indicate analytical range not available
    // Subclasses should override with analytical calculation
    return null;
  }

  /**
   * Get parameter metadata for UI
   * @returns {Array<{name: string, type: string, default: number, min?: number, max?: number, step?: number}>}
   */
  static getParameterMetadata() {
    return [];
  }

  /**
   * Clone this term
   * @returns {FunctionTerm2D}
   */
  clone() {
    return new this.constructor({ ...this.params });
  }

  /**
   * Serialize to JSON
   * @returns {Object}
   */
  toJSON() {
    return {
      type: this.type,
      params: { ...this.params }
    };
  }

  /**
   * Check if this term is bipolar (can produce negative values)
   * @returns {boolean}
   */
  static isBipolar() {
    return false;
  }
}

// Center controls and plot handles share one range. An image with Corner
// indexing can use every coordinate from zero through the last column or
// row. As in the optics generators, allow the center beyond the grid too.
export function centerParameters2D(type = 'number') {
  const bounds = { type, default: 0, min: -16384, max: 16384, step: 1 };
  return [
    { name: 'centerX', displayName: 'Center X', label: 'x_0', ...bounds },
    { name: 'centerY', displayName: 'Center Y', label: 'y_0', ...bounds },
  ];
}
