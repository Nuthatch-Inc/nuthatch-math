import { poissonProcessParameters } from './poissonProcessParameters.js';
import { complexNoiseEquation } from '../noiseEquation.js';
import { impulseParameters } from './impulseParameters.js';
import { fmt, fmtCompactLatex, fmtWithOffset } from '../equationFormatting.js';
/**
 * Impulse-related function term classes
 * Delta functions, comb functions, and Poisson processes
 */

import { FunctionTerm1D } from '../FunctionTerm.js';
import { createRandom } from '../random.js';

// Coordinate arrays can be descending or repeated in embedded 2D slices.
// Avoid argument spreading, which also fails for large sampled domains.
function coordinateBounds(indices) {
  let minX = Infinity, maxX = -Infinity;
  for (let i = 0; i < indices.length; i++) {
    minX = Math.min(minX, indices[i]);
    maxX = Math.max(maxX, indices[i]);
  }
  return { minX, maxX };
}

// Binary lookup writes directly into caller buffers, including duplicate samples.
// Arbitrarily ordered grids retain exact placement through a linear lookup.
function coordinateOrder(indices) {
  let direction = 0;
  for (let i = 1; i < indices.length; i++) {
    const delta = Math.sign(indices[i] - indices[i - 1]);
    if (delta && direction && delta !== direction) return 0;
    if (delta) direction = delta;
  }
  return direction || 1;
}

function writeCoordinate(indices, direction, x, real, imag, realValue, imagValue) {
  if (direction === 0) {
    for (let i = 0; i < indices.length; i++) if (indices[i] === x) {
      real[i] = realValue;
      if (imag) imag[i] = imagValue;
    }
    return;
  }
  let low = 0, high = indices.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if ((indices[middle] - x) * direction < 0) low = middle + 1;
    else high = middle;
  }
  for (let i = low; i < indices.length && indices[i] === x; i++) {
    real[i] = realValue;
    if (imag) imag[i] = imagValue;
  }
}

/**
 * Delta function term (Dirac impulse)
 * Formula: A₀ × δ[x - x₀]
 * Matches SignalShow's DeltaFunctionTerm1D
 */
export class DeltaFunctionTerm1D extends FunctionTerm1D {
  static requiresSampleGrid() { return true; }
  constructor(params = {}) {
    super('delta', impulseParameters(params, 'delta'));
  }

  /**
   * Returns true if this function oscillates between positive and negative values
   * @returns {boolean}
   */
  static isBipolar() {
    return false;
  }

  /**
   * Get the analytical min/max range of this function.
   * Delta is unipolar: ranges from 0 to amplitude (or amplitude to 0 if negative).
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0
      ? { min: 0, max: amplitude }
      : { min: amplitude, max: 0 };
  }

  /**
   * Returns true to indicate this is a delta-based function that should render as arrows
   * @returns {boolean}
   */
  static isDeltaFunction() {
    return true;
  }

  /**
   * Get parameter metadata for UI
   * @returns {Array<Object>}
   */
  static getParameterMetadata() {
    return [
      {
        name: 'amplitude',
        label: 'A_0',
        type: 'number',
        default: 1.0,
        min: -1000,
        max: 1000,
        step: 0.1,
        unit: ''
      },
      {
        name: 'center',
        label: 'x_0',
        type: 'number',
        default: 0.0,
        min: -1000,
        max: 1000,
        step: 1.0,
        unit: ''
      }
    ];
  }

  /**
   * Generate delta function values at given indices
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of y-values
   */
  generate(indices) {
    const { amplitude, center } = this.params;
    const centerInt = Math.round(center);
    const epsilon = 1e-8;
    const dimension = indices.length;
    const delta = new Array(dimension).fill(0);

    for (let i = 0; i < dimension; i++) {
      if (Math.abs(indices[i] - centerInt) <= epsilon) {
        delta[i] = amplitude;
      }
    }

    return delta;
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center } = this.params;
    const centerInt = Math.round(center);
    const epsilon = 1e-8;
    const dimension = indices.length;

    // Clear buffer
    for (let i = 0; i < dimension; i++) {
      outputBuffer[i] = 0;
    }

    for (let i = 0; i < dimension; i++) {
      if (Math.abs(indices[i] - centerInt) <= epsilon) {
        outputBuffer[i] = amplitude;
      }
    }
  }

  /**
   * Get the positions and amplitudes of all deltas
   * Used for arrow rendering
   * @param {number[]} indices - Array of x-values (defines visible range)
   * @returns {Array<{x: number, amplitude: number}>}
   */
  getDeltaPositions(indices) {
    const { amplitude, center } = this.params;
    const { minX, maxX } = coordinateBounds(indices);

    // Only return delta if it's within the visible range
    const centerInt = Math.round(center);
    if (centerInt >= minX && centerInt <= maxX) {
      return [{ x: centerInt, amplitude }];
    }
    return [];
  }

  /**
   * Get equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const { amplitude, center: rawCenter } = this.params;
    const center = Math.round(rawCenter);
    const x = variables[0];



    let eq = '';

    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    eq += `δ[${fmtWithOffset(x, center, fmt)}]`;

    return eq;
  }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const { amplitude, center: rawCenter } = this.params;
    const center = Math.round(rawCenter);
    const x = variables[0];

    const fmt = formatNumber;

    let latex = '';

    // Amplitude prefix
    if (amplitude !== 1.0) {
      if (amplitude === -1.0) {
        latex += '-';
      } else {
        latex += `${fmt(amplitude)} \\cdot `;
      }
    }

    latex += '\\delta\\left[';

    // Build argument: x - x₀
    if (center === 0) {
      latex += x;
    } else {

      latex += `${fmtWithOffset(x, center, fmt)}`;
    }

    latex += '\\right]';

    return latex;
  }

  /**
   * Get display name
   * @returns {string}
   */
  getDisplayName() {
    return 'Delta';
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {DeltaFunctionTerm1D}
   */
  static fromJSON(json) {
    return new DeltaFunctionTerm1D(json.params);
  }
}

/**
 * Delta Pair (Even) function term - symmetric pair of Dirac deltas
 * Formula: A₀ × (δ[x - x₀ + b₀] + δ[x - x₀ - b₀])
 * Both deltas have same positive amplitude
 * Matches SignalShow's DeltaPairEvenFunctionTerm1D
 */
export class DeltaPairEvenFunctionTerm1D extends FunctionTerm1D {
  static requiresSampleGrid() { return true; }
  constructor(params = {}) {
    super('delta-pair-even', impulseParameters(params, 'delta-pair-even'));
  }

  /**
   * Returns true if this function oscillates between positive and negative values
   * @returns {boolean}
   */
  static isBipolar() {
    return false;
  }

  /**
   * Get the analytical min/max range of this function.
   * Delta pair (even) is unipolar: both deltas have same sign amplitude.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const amplitude = this.params.amplitude * (Math.round(this.params.width) === 0 ? 2 : 1);
    return amplitude >= 0
      ? { min: 0, max: amplitude }
      : { min: amplitude, max: 0 };
  }

  /**
   * Returns true to indicate this is a delta-based function that should render as arrows
   * @returns {boolean}
   */
  static isDeltaFunction() {
    return true;
  }

  /**
   * Returns true because width handle should appear at center + width (full width symmetric)
   * Box is drawn from center-width to center+width
   * @returns {boolean}
   */
  static isFullWidthSymmetric() {
    return true;
  }

  /**
   * Get parameter metadata for UI
   * @returns {Array<Object>}
   */
  static getParameterMetadata() {
    return [
      {
        name: 'amplitude',
        label: 'A_0',
        type: 'number',
        default: 1.0,
        min: -1000,
        max: 1000,
        step: 0.1,
        unit: ''
      },
      {
        name: 'center',
        label: 'x_0',
        type: 'number',
        default: 0.0,
        min: -1000,
        max: 1000,
        step: 1.0,
        unit: ''
      },
      {
        name: 'width',
        label: 'b_0',
        displayName: 'spacing',
        type: 'number',
        default: 16.0,
        min: 1,
        max: 1000,
        step: 1.0,
        unit: ''
      }
    ];
  }

  /**
   * Generate delta pair (even) values at given indices
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of y-values
   */
  generate(indices) {
    const { amplitude, center, width } = this.params;
    const dimension = indices.length;
    const deltaPair = new Array(dimension);
    const centerInt = Math.round(center);
    const widthInt = Math.round(width);
    const rightPos = centerInt + widthInt;
    const leftPos = centerInt - widthInt;
    const epsilon = 1e-8;

    for (let i = 0; i < dimension; i++) {
      const x = indices[i];
      deltaPair[i] = amplitude * (Number(Math.abs(x - rightPos) <= epsilon) + Number(Math.abs(x - leftPos) <= epsilon));
    }

    return deltaPair;
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width } = this.params;
    const dimension = indices.length;
    const centerInt = Math.round(center);
    const widthInt = Math.round(width);
    const rightPos = centerInt + widthInt;
    const leftPos = centerInt - widthInt;
    const epsilon = 1e-8;

    for (let i = 0; i < dimension; i++) {
      const x = indices[i];
      outputBuffer[i] = amplitude * (Number(Math.abs(x - rightPos) <= epsilon) + Number(Math.abs(x - leftPos) <= epsilon));
    }
  }

  /**
   * Get the positions and amplitudes of all deltas
   * Used for arrow rendering
   * @param {number[]} indices - Array of x-values (defines visible range)
   * @returns {Array<{x: number, amplitude: number}>}
   */
  getDeltaPositions(indices) {
    const { amplitude, center, width } = this.params;
    const { minX, maxX } = coordinateBounds(indices);
    const deltas = [];

    const centerInt = Math.round(center), widthInt = Math.round(width);
    const leftPos = centerInt - widthInt;
    const rightPos = centerInt + widthInt;
    if (widthInt === 0) return centerInt >= minX && centerInt <= maxX ? [{x: centerInt, amplitude: 2 * amplitude}] : [];

    if (leftPos >= minX && leftPos <= maxX) {
      deltas.push({ x: leftPos, amplitude });
    }
    if (rightPos >= minX && rightPos <= maxX) {
      deltas.push({ x: rightPos, amplitude });
    }

    return deltas;
  }

  /**
   * Get equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const { amplitude, center: rawCenter, width: rawWidth } = this.params;
    // Equations describe the same integer grid used by samples and arrows.
    const center = Math.round(rawCenter);
    const width = Math.round(rawWidth);
    const x = variables[0];


    // Format the arguments for left and right deltas
    // Left: x - x₀ + b₀  (position at x₀ - b₀)
    // Right: x - x₀ - b₀  (position at x₀ + b₀)
    const fmtLeftArg = () => {
      if (center === 0 && width === 0) return x;
      const combined = -center + width;
      if (combined === 0) return x;
      const absVal = Math.abs(combined);
      const sign = combined > 0 ? '+' : '-';
      return `${x} ${sign} ${fmt(absVal)}`;
    };

    const fmtRightArg = () => {
      if (center === 0 && width === 0) return x;
      const combined = -center - width;
      if (combined === 0) return x;
      const absVal = Math.abs(combined);
      const sign = combined > 0 ? '+' : '-';
      return `${x} ${sign} ${fmt(absVal)}`;
    };

    let eq = '';

    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    eq += `(δ[${fmtLeftArg()}] + δ[${fmtRightArg()}])`;

    return eq;
  }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const { amplitude, center: rawCenter, width: rawWidth } = this.params;
    // Equations describe the same integer grid used by samples and arrows.
    const center = Math.round(rawCenter);
    const width = Math.round(rawWidth);
    const x = variables[0];

    const fmt = formatNumber;

    let latex = '';

    // Amplitude prefix
    if (amplitude !== 1.0) {
      if (amplitude === -1.0) {
        latex += '-';
      } else {
        latex += `${fmt(amplitude)} \\cdot `;
      }
    }

    // Format the arguments for left and right deltas
    // Left delta at position x₀ - b₀: argument is x - x₀ + b₀
    // Right delta at position x₀ + b₀: argument is x - x₀ - b₀
    const fmtLeftArg = () => {
      const combined = -center + width;
      if (combined === 0) return x;
      const absVal = Math.abs(combined);
      const sign = combined > 0 ? '+' : '-';
      return `${x} ${sign} ${fmt(absVal)}`;
    };

    const fmtRightArg = () => {
      const combined = -center - width;
      if (combined === 0) return x;
      const absVal = Math.abs(combined);
      const sign = combined > 0 ? '+' : '-';
      return `${x} ${sign} ${fmt(absVal)}`;
    };

    latex += `\\left(\\delta\\left[${fmtLeftArg()}\\right] + \\delta\\left[${fmtRightArg()}\\right]\\right)`;

    return latex;
  }

  /**
   * Get display name
   * @returns {string}
   */
  getDisplayName() {
    return 'Delta Pair (Even)';
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {DeltaPairEvenFunctionTerm1D}
   */
  static fromJSON(json) {
    return new DeltaPairEvenFunctionTerm1D(json.params);
  }
}

/**
 * Delta Pair (Odd) function term - antisymmetric pair of Dirac deltas
 * Formula: A₀ × (δ[x - x₀ + b₀] - δ[x - x₀ - b₀])
 * Left delta is positive, right delta is negative
 * Matches SignalShow's DeltaPairOddFunctionTerm1D
 */
export class DeltaPairOddFunctionTerm1D extends FunctionTerm1D {
  static requiresSampleGrid() { return true; }
  constructor(params = {}) {
    super('delta-pair-odd', impulseParameters(params, 'delta-pair-odd'));
  }

  /**
   * Returns true if this function oscillates between positive and negative values
   * @returns {boolean}
   */
  static isBipolar() {
    return true; // Has positive and negative deltas
  }

  /**
   * Get the analytical min/max range of this function.
   * Delta pair (odd) is bipolar: one positive delta, one negative delta.
   * Range is symmetric: [-|amplitude|, |amplitude|]
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const absAmp = Math.round(this.params.width) === 0 ? 0 : Math.abs(this.params.amplitude);
    return { min: -absAmp, max: absAmp };
  }

  /**
   * Returns true to indicate this is a delta-based function that should render as arrows
   * @returns {boolean}
   */
  static isDeltaFunction() {
    return true;
  }

  /**
   * Returns true because width handle should appear at center + width (full width symmetric)
   * Box is drawn from center-width to center+width
   * @returns {boolean}
   */
  static isFullWidthSymmetric() {
    return true;
  }

  /**
   * Get parameter metadata for UI
   * @returns {Array<Object>}
   */
  static getParameterMetadata() {
    return [
      {
        name: 'amplitude',
        label: 'A_0',
        type: 'number',
        default: 1.0,
        min: -1000,
        max: 1000,
        step: 0.1,
        unit: ''
      },
      {
        name: 'center',
        label: 'x_0',
        type: 'number',
        default: 0.0,
        min: -1000,
        max: 1000,
        step: 1.0,
        unit: ''
      },
      {
        name: 'width',
        label: 'b_0',
        displayName: 'spacing',
        type: 'number',
        default: 16.0,
        min: 1,
        max: 1000,
        step: 1.0,
        unit: ''
      }
    ];
  }

  /**
   * Generate delta pair (odd) values at given indices
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of y-values
   */
  generate(indices) {
    const { amplitude, center, width } = this.params;
    const dimension = indices.length;
    const deltaPair = new Array(dimension);
    const centerInt = Math.round(center);
    const widthInt = Math.round(width);
    const rightPos = centerInt + widthInt;
    const leftPos = centerInt - widthInt;
    const epsilon = 1e-8;

    for (let i = 0; i < dimension; i++) {
      const x = indices[i];
      deltaPair[i] = amplitude * (Number(Math.abs(x - leftPos) <= epsilon) - Number(Math.abs(x - rightPos) <= epsilon));
    }

    return deltaPair;
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width } = this.params;
    const dimension = indices.length;
    const centerInt = Math.round(center);
    const widthInt = Math.round(width);
    const rightPos = centerInt + widthInt;
    const leftPos = centerInt - widthInt;
    const epsilon = 1e-8;

    for (let i = 0; i < dimension; i++) {
      const x = indices[i];
      outputBuffer[i] = amplitude * (Number(Math.abs(x - leftPos) <= epsilon) - Number(Math.abs(x - rightPos) <= epsilon));
    }
  }

  /**
   * Get the positions and amplitudes of all deltas
   * Used for arrow rendering
   * @param {number[]} indices - Array of x-values (defines visible range)
   * @returns {Array<{x: number, amplitude: number}>}
   */
  getDeltaPositions(indices) {
    const { amplitude, center, width } = this.params;
    const { minX, maxX } = coordinateBounds(indices);
    const deltas = [];

    const centerInt = Math.round(center), widthInt = Math.round(width);
    if (widthInt === 0) return [];
    const leftPos = centerInt - widthInt;
    const rightPos = centerInt + widthInt;

    // Left delta is positive
    if (leftPos >= minX && leftPos <= maxX) {
      deltas.push({ x: leftPos, amplitude: amplitude });
    }
    // Right delta is negative
    if (rightPos >= minX && rightPos <= maxX) {
      deltas.push({ x: rightPos, amplitude: -amplitude });
    }

    return deltas;
  }

  /**
   * Get equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const { amplitude, center: rawCenter, width: rawWidth } = this.params;
    // Equations describe the same integer grid used by samples and arrows.
    const center = Math.round(rawCenter);
    const width = Math.round(rawWidth);
    const x = variables[0];


    // Format the arguments for left and right deltas
    const fmtLeftArg = () => {
      if (center === 0 && width === 0) return x;
      const combined = -center + width;
      if (combined === 0) return x;
      const absVal = Math.abs(combined);
      const sign = combined > 0 ? '+' : '-';
      return `${x} ${sign} ${fmt(absVal)}`;
    };

    const fmtRightArg = () => {
      if (center === 0 && width === 0) return x;
      const combined = -center - width;
      if (combined === 0) return x;
      const absVal = Math.abs(combined);
      const sign = combined > 0 ? '+' : '-';
      return `${x} ${sign} ${fmt(absVal)}`;
    };

    let eq = '';

    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    eq += `(δ[${fmtLeftArg()}] - δ[${fmtRightArg()}])`;

    return eq;
  }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const { amplitude, center: rawCenter, width: rawWidth } = this.params;
    // Equations describe the same integer grid used by samples and arrows.
    const center = Math.round(rawCenter);
    const width = Math.round(rawWidth);
    const x = variables[0];

    const fmt = formatNumber;

    let latex = '';

    // Amplitude prefix
    if (amplitude !== 1.0) {
      if (amplitude === -1.0) {
        latex += '-';
      } else {
        latex += `${fmt(amplitude)} \\cdot `;
      }
    }

    // Format the arguments for left and right deltas
    // Left delta at position x₀ - b₀: argument is x - x₀ + b₀
    // Right delta at position x₀ + b₀: argument is x - x₀ - b₀
    const fmtLeftArg = () => {
      const combined = -center + width;
      if (combined === 0) return x;
      const absVal = Math.abs(combined);
      const sign = combined > 0 ? '+' : '-';
      return `${x} ${sign} ${fmt(absVal)}`;
    };

    const fmtRightArg = () => {
      const combined = -center - width;
      if (combined === 0) return x;
      const absVal = Math.abs(combined);
      const sign = combined > 0 ? '+' : '-';
      return `${x} ${sign} ${fmt(absVal)}`;
    };

    latex += `\\left(\\delta\\left[${fmtLeftArg()}\\right] - \\delta\\left[${fmtRightArg()}\\right]\\right)`;

    return latex;
  }

  /**
   * Get display name
   * @returns {string}
   */
  getDisplayName() {
    return 'Delta Pair (Odd)';
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {DeltaPairOddFunctionTerm1D}
   */
  static fromJSON(json) {
    return new DeltaPairOddFunctionTerm1D(json.params);
  }
}

// Reduce coordinates separately. Even two safe integers can have a
// difference too large to preserve the low bits of the sample position.
function combResidue(x, spacing) {
  const r = x % spacing;
  return r < 0 ? r + spacing : r;
}

/**
 * Comb function term (Dirac comb / Shah function)
 * Formula: A₀ × Σ δ[x - x₀ - n×b₀] for all integers n
 * Matches SignalShow's CombFunctionTerm1D
 */
export class CombFunctionTerm1D extends FunctionTerm1D {
  static requiresSampleGrid() { return true; }
  constructor(params = {}) {
    super('comb', impulseParameters(params, 'comb'));
  }

  /**
   * Returns true if this function oscillates between positive and negative values
   * @returns {boolean}
   */
  static isBipolar() {
    return false;
  }

  /**
   * Get the analytical min/max range of this function.
   * Comb is unipolar: all deltas have same sign amplitude.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0
      ? { min: 0, max: amplitude }
      : { min: amplitude, max: 0 };
  }

  /**
   * Returns true to indicate this is a delta-based function that should render as arrows
   * @returns {boolean}
   */
  static isDeltaFunction() {
    return true;
  }

  /**
   * Returns true because width handle should appear at center + width (asymmetric)
   * Box is drawn from center to center+width
   * @returns {boolean}
   */
  static isAsymmetricWidth() {
    return true;
  }

  /**
   * Get parameter metadata for UI
   * @returns {Array<Object>}
   */
  static getParameterMetadata() {
    return [
      {
        name: 'amplitude',
        label: 'A_0',
        type: 'number',
        default: 1.0,
        min: -1000,
        max: 1000,
        step: 0.1,
        unit: ''
      },
      {
        name: 'center',
        label: 'x_0',
        type: 'number',
        default: 0.0,
        min: -1000,
        max: 1000,
        step: 1.0,
        unit: ''
      },
      {
        name: 'width',
        label: 'b_0',
        displayName: 'spacing',
        type: 'number',
        default: 16.0,
        min: 1,
        max: 1000,
        step: 1.0,
        unit: ''
      }
    ];
  }

  /**
   * Generate comb function values at given indices
   * Places amplitude at center and all integer multiples of width (spacing)
   * Writes each sample once, including repeated coordinates
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of y-values
   */
  generate(indices) {
    const result = new Array(indices.length);
    this.generateInto(indices, result);
    return result;
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width } = this.params;
    const spacing = Math.abs(Math.round(width));
    if (spacing === 0) {
      for (let i = 0; i < indices.length; i++) outputBuffer[i] = 0;
      return;
    }
    // JavaScript remainders have the sign of the coordinate. Check both
    // representatives without rounding a fractional coordinate onto a site.
    const positive = combResidue(Math.round(center), spacing);
    const negative = positive - spacing;
    for (let i = 0; i < indices.length; i++) {
      const r = indices[i] % spacing;
      outputBuffer[i] = r === positive || r === negative ? amplitude : 0;
    }
  }

  /**
   * Get the positions and amplitudes of all deltas in the visible range
   * Used for arrow rendering
   * @param {number[]} indices - Array of x-values (defines visible range)
   * @returns {Array<{x: number, amplitude: number}>}
   */
  getDeltaPositions(indices) {
    const { amplitude, center, width } = this.params;
    const spacing = Math.abs(Math.round(width));
    if (spacing === 0) return [];

    const { minX, maxX } = coordinateBounds(indices);
    const deltas = [];

    // Walk visible coordinates. The index of the first multiple relative
    // to a distant center can be so large that adding one never advances.
    const start = Math.ceil(minX);
    const gap = combResidue(Math.round(center), spacing) - combResidue(start, spacing);
    for (let x = start + (gap < 0 ? gap + spacing : gap); x <= maxX; x += spacing) {
      deltas.push({ x, amplitude });
      if (x + spacing === x) break;
    }

    return deltas;
  }

  /**
   * Get equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const { amplitude, center: rawCenter, width: rawWidth } = this.params;
    // Equations describe the same integer grid used by samples and arrows.
    const center = Math.round(rawCenter);
    const width = Math.round(rawWidth);
    if (width === 0) return '0'; // Empty sampled comb at zero spacing.
    const x = variables[0];



    let eq = '';

    // Preserve the normalization as a ratio instead of rounding A/|b| first.
    const spacing = Math.abs(width);
    if (spacing !== 1) {
      eq += `(${fmt(amplitude)} / ${fmt(spacing)}) × `;
    } else if (amplitude !== 1) {
      eq += `${fmt(amplitude)} × `;
    }

    eq += 'COMB[';

    if (center === 0 && width === 1) {
      eq += x;
    } else if (center === 0) {
      eq += `${x} / ${fmt(width)}`;
    } else if (width === 1) {
      eq += fmtWithOffset(x, center, fmt);
    } else {
      eq += `(${fmtWithOffset(x, center, fmt)}) / ${fmt(width)}`;
    }

    eq += ']';

    return eq;
  }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const { amplitude, center: rawCenter, width: rawWidth } = this.params;
    // Equations describe the same integer grid used by samples and arrows.
    const center = Math.round(rawCenter);
    const width = Math.round(rawWidth);
    if (width === 0) return '0'; // Empty sampled comb at zero spacing.
    const x = variables[0];

    const fmt = formatNumber;

    let latex = '';

    // Each continuous impulse has weight A, independently of spacing.
    const spacing = Math.abs(width);
    if (spacing !== 1) {
      latex += `\\frac{${fmt(amplitude)}}{${fmt(spacing)}} \\cdot `;
    } else if (amplitude !== 1) {
      if (amplitude === -1) {
        latex += '-';
      } else {
        latex += `${fmt(amplitude)} \\cdot `;
      }
    }

    latex += '\\mathrm{COMB}\\left[';

    // Build argument: (x - x₀) / b₀
    let arg;
    if (center === 0) {
      if (width === 1) {
        arg = x;
      } else {
        arg = `\\frac{${x}}{${fmt(width)}}`;
      }
    } else {

      if (width === 1) {
        arg = `(${fmtWithOffset(x, center, fmt)})`;
      } else {
        arg = `\\frac{${fmtWithOffset(x, center, fmt)}}{${fmt(width)}}`;
      }
    }

    latex += arg;
    latex += '\\right]';

    return latex;
  }

  /**
   * Get display name
   * @returns {string}
   */
  getDisplayName() {
    return 'Comb';
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {CombFunctionTerm1D}
   */
  static fromJSON(json) {
    return new CombFunctionTerm1D(json.params);
  }
}

/**
 * Poisson Process function term
 * Random impulse train with exponentially distributed inter-arrival times
 * Rate parameter λ controls average number of events per unit interval
 */
export class PoissonProcessFunctionTerm1D extends FunctionTerm1D {
  static hasDistinctComplexLaw = true;

  static requiresSampleGrid() {
    return true;
  }

  constructor(params = {}) {
    super('poisson-process', poissonProcessParameters(params));
  }

  static isBipolar() {
    return true;  // Amplitude can be positive or negative
  }

  /**
   * Get the analytical min/max range of this function.
   * Covers real events and both channels of random-phase complex events.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const extent = Math.abs(this.params.amplitude);
    return { min: -extent, max: extent };
  }

  /**
   * Indicate this is a delta-based function so it renders as arrows
   */
  static isDeltaFunction() {
    return true;
  }

  static getParameterMetadata() {
    return [
      {
        name: 'amplitude',
        label: 'A_0',
        displayName: 'Amplitude',
        type: 'number',
        default: 1.0,
        min: -1000,
        max: 1000,
        step: 0.1,
        unit: ''
      },
      {
        name: 'rate',
        label: '\u03BB',
        displayName: 'Rate',
        type: 'number',
        default: 0.1,
        min: 0,
        max: 10,
        step: 0.01,
        unit: ''
      },
      {
        name: 'seed',
        label: 'seed',
        displayName: 'Seed',
        type: 'integer',
        default: 1,
        min: 0,
        max: 999999,
        step: 1,
        unit: ''
      }
    ];
  }

  /**
   * Generate impulse train values at given indices. Uses exponential inter-arrival times
   * with rate λ. Maps event times to integer indices using Math.floor.
   */
  generate(indices) {
    const result = new Array(indices.length);
    this.generateInto(indices, result);
    return result;
  }

  generateInto(indices, outputBuffer) {
    const { amplitude } = this.params;
    const direction = coordinateOrder(indices);
    for (let i = 0; i < indices.length; i++) outputBuffer[i] = 0;
    this._visitEvents(indices, false, x => {
      writeCoordinate(indices, direction, x, outputBuffer, null, amplitude, 0);
    });
  }

  /** One arrow per occupied sample, matching the sampled signal. */
  getDeltaPositions(indices) {
    const { amplitude } = this.params;
    const positions = new Set();
    this._visitEvents(indices, false, x => positions.add(x));
    return Array.from(positions, x => ({ x, amplitude }));
  }

  getEquation(variables = ['x'], { complex = false } = {}) {
    const { amplitude, rate } = this.params;
    const scalar = `${amplitude === 1 ? '' : `${fmt(amplitude)} × `}OccupiedPoisson(λ=${fmt(rate)})`;
    return complex ? complexNoiseEquation('poisson-process', scalar) : scalar;
  }

  getLatexEquation(variables = ['x'], { complex = false, formatNumber = fmtCompactLatex } = {}) {
    const { amplitude, rate } = this.params;
    const scalar = `${amplitude === 1 ? '' : `${formatNumber(amplitude)} \\cdot `}\\operatorname{OccupiedPoisson}(\\lambda=${formatNumber(rate)})`;
    return complex ? complexNoiseEquation('poisson-process', scalar, true) : scalar;
  }

  getDisplayName() {
    return 'Poisson Process';
  }

  /**
   * Sample events once in seeded order, independently of coordinate ordering.
   * A real sample records occupancy; a complex sample keeps the final event's
   * phase at that integer coordinate, matching the established collision rule.
   * Independent streams anchor both half-lines at zero, so cropping a window
   * or requesting phases cannot move existing events.
   */
  _visitEvents(indices, complex, visit) {
    const { amplitude, rate: lambda, seed } = this.params;
    if (!lambda || lambda <= 0 || amplitude === 0 || indices.length === 0) return;

    const { minX, maxX } = coordinateBounds(indices);
    // A stationary Poisson process has exponential waiting times on either
    // side of zero. Uniform initialization biased the origin, and sharing one
    // consumed stream made negative events depend on the positive window edge.
    const forward = createRandom(seed);
    const backward = createRandom(seed ^ 0x9e3779b9);
    const forwardPhase = complex ? createRandom(seed ^ 0x85ebca6b) : null;
    const backwardPhase = complex ? createRandom(seed ^ 0xc2b2ae35) : null;
    let t = forward.nextExponential(lambda);
    // Sample x represents the complete half-open unit interval [x,x+1).
    while (t < maxX + 1) {
      const x = Math.floor(t);
      const phase = complex ? forwardPhase.next() * 2 * Math.PI - Math.PI : 0;
      if (x >= minX && x <= maxX) visit(x, phase);
      t += forward.nextExponential(lambda);
    }
    t = -backward.nextExponential(lambda);
    while (t >= minX) {
      const x = Math.floor(t);
      const phase = complex ? backwardPhase.next() * 2 * Math.PI - Math.PI : 0;
      if (x >= minX && x <= maxX) visit(x, phase);
      t -= backward.nextExponential(lambda);
    }
  }

  /**
   * Generate complex Poisson process: events occur at shared random times,
   * each with random phase φ_k ~ U(-π, π). Returns { real, imag } arrays.
   */
  generateComplex(indices) {
    const real = new Float64Array(indices.length);
    const imag = new Float64Array(indices.length);
    this.generateComplexInto(indices, real, imag);
    return { real, imag };
  }

  generateComplexInto(indices, real, imag) {
    const { amplitude } = this.params;
    const direction = coordinateOrder(indices);
    real.fill(0, 0, indices.length);
    imag.fill(0, 0, indices.length);
    this._visitEvents(indices, true, (x, phase) => {
      writeCoordinate(indices, direction, x, real, imag, amplitude * Math.cos(phase), amplitude * Math.sin(phase));
    });
    return { real, imag };
  }

  /** Return the same final event at each coordinate as complex generation. */
  getComplexDeltaPositions(indices) {
    const { amplitude } = this.params;
    const events = new Map();
    this._visitEvents(indices, true, (x, phase) => events.set(x, phase));
    return Array.from(events, ([x, phase]) => ({
      x, realAmplitude: amplitude * Math.cos(phase), imagAmplitude: amplitude * Math.sin(phase),
    }));
  }

  static supportsComplex() {
    return true;
  }

  static fromJSON(json) {
    return new PoissonProcessFunctionTerm1D(json.params);
  }
}
