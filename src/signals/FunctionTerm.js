/**
 * Base class for 1D function terms
 */
export class FunctionTerm1D {
  // Sample sequences cannot be evaluated by passing unordered per-pixel coordinates.
  static requiresSampleGrid() {
    return this.isNoise?.() === true;
  }

  constructor(type, params = {}) {
    this.type = type;
    this.params = params;
  }

  /**
   * Get the analytical range [min, max] for this function based on its parameters.
   *
   * For functions with deterministic output ranges (sine, cosine, windows, etc.),
   * this returns the exact min/max without needing to scan generated data.
   *
   * For functions with constant output (zero, constant), this returns a range
   * with built-in padding for proper plot display (e.g., constant 5 returns
   * { min: 4.5, max: 5.5 } so the line appears centered in the plot).
   *
   * For unbounded functions (line, monomial), the dimension parameter is used
   * to compute the range over the actual x-domain.
   *
   * @param {number} [dimension] - Signal dimension (sample count), used for unbounded functions
   * @returns {{ min: number, max: number }} Range object with min and max values
   */
  getRange(dimension) {
    throw new Error('getRange() must be implemented by subclass');
  }

  /**
   * Generate function values at given indices
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of y-values
   */
  generate(indices) {
    throw new Error('generate() must be implemented by subclass');
  }

  /**
   * Generate function values into a provided output buffer.
   * This avoids allocating a new array on every call, essential for performance.
   * Default implementation delegates to generate() for backward compatibility.
   *
   * @param {number[]} indices - Array of x-values
   * @param {Float64Array|number[]} outputBuffer - Buffer to write values into
   */
  generateInto(indices, outputBuffer) {
    const result = this.generate(indices);
    for (let i = 0; i < result.length; i++) {
      outputBuffer[i] = result[i];
    }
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
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    return this.getDisplayName();
  }

  /**
   * Get LaTeX equation string (for display mode, proper mathematical notation)
   * Override in subclasses to provide proper LaTeX rendering
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @param {Object} [options] - Presentation options; no numerical evaluation
   * @param {Function} [options.formatNumber] - Optional numeric LaTeX formatter
   * @returns {string} LaTeX string
   */
  getLatexEquation(variables = ['x']) {
    // Default fallback: escape the equation for KaTeX display
    // Subclasses should override with proper LaTeX
    const eq = this.getEquation(variables);
    // Escape special LaTeX characters for plain text display
    return `\\text{${eq.replace(/[\\{}$%&_^~#]/g, '\\$&')}}`;
  }

  /**
   * Clone this term
   * @returns {FunctionTerm1D}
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
   * Deserialize from JSON
   * @param {Object} json
   * @returns {FunctionTerm1D}
   */
  static fromJSON(json) {
    // This will be overridden by specific term types
    throw new Error('fromJSON() must be implemented by subclass');
  }
}
