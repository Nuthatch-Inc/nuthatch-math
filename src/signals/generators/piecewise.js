import { doubleSlitParameters } from './doubleSlitParameters.js';
import { scaledExponential } from './scaledArithmetic.js';
import { generatorWidth } from './generatorWidth.js';
import { fmt, fmtBoundary, fmtBoundaryLatex, fmtCompactLatex, fmtWithOffset } from '../equationFormatting.js';
import { FunctionTerm1D } from '../FunctionTerm.js';
import { sampleDomain1D } from '../../grid.js';
import { rectangleParameters } from './rectangleParameters.js';
import { triangleParameters } from './triangleParameters.js';
import { stepSignumParameters } from './stepSignumParameters.js';
import { stepExponentialParameters } from './stepExponentialParameters.js';
import { stairstepValue, stairstepParameters } from './stairstepParameters.js';

// ============================================================================
// PIECEWISE FUNCTIONS: Rectangle, Triangle, Step, StepExponential, Signum, Stairstep, DoubleSlit
// ============================================================================

// A translated step and a rectangle share the same argument. At a
// sampled edge even a small change in the scale or center matters.
function edgeEquation(name, x, { amplitude, center }, scale) {
  const prefix = amplitude === 1 ? '' : `${fmtBoundary(amplitude)} × `;
  const shifted = fmtWithOffset(x, center, fmtBoundary);
  const numerator = center !== 0 && scale !== 1 ? `(${shifted})` : shifted;
  const argument = scale === 1 ? numerator : `${numerator} / ${fmtBoundary(scale)}`;
  return `${prefix}${name}[${argument}]`;
}

function edgeLatex(name, x, { amplitude, center }, scale, format = fmtBoundaryLatex) {
  const prefix = amplitude === 1 ? '' : amplitude === -1 ? '-' : `${format(amplitude)} \\cdot `;
  const shifted = fmtWithOffset(x, center, format);
  const argument = scale === 1 ? shifted : `\\frac{${shifted}}{${format(scale)}}`;
  return `${prefix}\\mathrm{${name}}\\left[${argument}\\right]`;
}

/**
 * Rectangle (box) function term
 * Formula: A₀ RECT[(x-x₀)/(2h)], h=width (positive half-width).
 * At either edge the value is A₀/2; outside it is zero.
 * Matches SignalShow's RectangleFunctionTerm1D
 */
export class RectangleFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('rectangle', rectangleParameters(params));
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
   * Rectangle is unipolar: 0 outside, amplitude inside.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0
      ? { min: 0, max: amplitude }
      : { min: amplitude, max: 0 };
  }

  /**
   * Place the width handle at the right edge: center + stored half-width.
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
        setsBoundary: true,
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
        setsBoundary: true,
        displayName: 'Half-Width',
        label: '\\tfrac{|b_0|}{2}',
        description: 'Distance from the center to either edge. The total width is twice this value; the samples at the edges have half the amplitude.',
        type: 'number',
        default: 32.0,
        min: 1e-6,
        max: 1000,
        step: 1.0,
        unit: ''
      }
    ];
  }

  /**
   * Generate rectangle values at given indices
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of y-values
   */
  generate(indices) {
    const { amplitude, center, width } = this.params;

    return indices.map(x => {
      const argument = Math.abs(x - center);

      if (argument < width) {
        return amplitude;  // Inside rectangle
      } else if (argument === width) {
        return amplitude / 2.0;  // On boundary of rectangle
      } else {
        return 0;  // Outside rectangle
      }
    });
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width } = this.params;
    const halfAmplitude = amplitude / 2.0;

    for (let i = 0; i < indices.length; i++) {
      const x = indices[i];
      const argument = Math.abs(x - center);

      if (argument < width) {
        outputBuffer[i] = amplitude;  // Inside rectangle
      } else if (argument === width) {
        outputBuffer[i] = halfAmplitude;  // On boundary
      } else {
        outputBuffer[i] = 0;  // Outside rectangle
      }
    }
  }

  // The printed scale is the full width.
  getEquation(variables = ['x']) {
    return edgeEquation('RECT', variables[0], this.params, 2 * this.params.width);
  }

  getLatexEquation(variables = ['x'], { formatNumber } = {}) {
    return edgeLatex('RECT', variables[0], this.params, 2 * this.params.width, formatNumber);
  }

  /**
   * Get display name based on parameters
   * @returns {string}
   */
  getDisplayName() {
    return 'Rectangle';
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {RectangleFunctionTerm1D}
   */
  static fromJSON(json) {
    return new RectangleFunctionTerm1D(json.params);
  }
}

/**
 * Triangle function term
 * Formula: A₀ × (1 - |x - x₀| / |b₀|) for |x - x₀| < |b₀|, 0 otherwise
 * Matches SignalShow's TriangleFunctionTerm1D
 */
export class TriangleFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('triangle', triangleParameters(params));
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
   * Triangle is unipolar: 0 at edges, amplitude at center.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0
      ? { min: 0, max: amplitude }
      : { min: amplitude, max: 0 };
  }

  /**
   * Returns true if width parameter represents full width (handle at center + width)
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
        displayName: 'Half-Width',
        label: 'b_0',
        type: 'number',
        default: 32.0,
        min: 1e-6,
        max: 1000,
        step: 1.0,
        unit: ''
      }
    ];
  }

  /**
   * Generate triangle values at given indices
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of y-values
   */
  generate(indices) {
    const { amplitude, center, width } = this.params;
    const absWidth = Math.abs(width);

    return indices.map(x => {
      const absDist = Math.abs(x - center);

      if (absDist < absWidth) {
        return amplitude * (1 - absDist / absWidth);
      } else {
        return 0;  // Outside triangle
      }
    });
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width } = this.params;
    const absWidth = Math.abs(width);

    for (let i = 0; i < indices.length; i++) {
      const x = indices[i];
      const absDist = Math.abs(x - center);

      if (absDist < absWidth) {
        // Divide the bounded distance first: amplitude/width can overflow even
        // when the requested value (including the peak) is finite.
        outputBuffer[i] = amplitude * (1 - absDist / absWidth);
      } else {
        outputBuffer[i] = 0;  // Outside triangle
      }
    }
  }

  /**
   * Get equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const { amplitude, center, width } = this.params;
    const x = variables[0];

    let eq = '';

    // Amplitude prefix
    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    // Main function
    eq += 'TRI[';

    // Argument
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
   * Get LaTeX equation representation
   * Formula: A₀ × TRI[(x - x₀)/b₀]
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string} LaTeX string
   */
  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const { amplitude, center, width } = this.params;
    const x = variables[0];

    const fmt = formatNumber;

    let latex = '';

    if (amplitude !== 1.0) {
      if (amplitude === -1.0) {
        latex += '-';
      } else {
        latex += `${fmt(amplitude)} \\cdot `;
      }
    }

    latex += '\\mathrm{TRI}\\left[';

    if (center === 0) {
      if (width === 1) {
        latex += x;
      } else {
        latex += `\\frac{${x}}{${fmt(width)}}`;
      }
    } else {

      if (width === 1) {
        latex += `${fmtWithOffset(x, center, fmt)}`;
      } else {
        latex += `\\frac{${fmtWithOffset(x, center, fmt)}}{${fmt(width)}}`;
      }
    }

    latex += '\\right]';

    return latex;
  }

  /**
   * Get display name based on parameters
   * @returns {string}
   */
  getDisplayName() {
    return 'Triangle';
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {TriangleFunctionTerm1D}
   */
  static fromJSON(json) {
    return new TriangleFunctionTerm1D(json.params);
  }
}

/**
 * Step function term
 * Formula: A₀ × STEP[(x - x₀) / b₀]
 * Returns A₀ for x > x₀, A₀/2 at x = x₀, 0 for x < x₀
 * Matches SignalShow's StepFunctionTerm1D
 */
export class StepFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('step', stepSignumParameters(params));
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
   * Step is unipolar: 0 on one side, amplitude on the other.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0
      ? { min: 0, max: amplitude }
      : { min: amplitude, max: 0 };
  }

  /**
   * Returns true for asymmetric functions where the width handle should be positioned
   * at center+width (not center+width/2) and overlay extends from center to center+width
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
        setsBoundary: true,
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
        type: 'number',
        default: 1.0,
        min: -1000,
        max: 1000,
        step: 0.1,
        unit: ''
      }
    ];
  }

  /**
   * Generate step values at given indices
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of y-values
   */
  generate(indices) {
    const { amplitude, center, width } = this.params;
    // Only the width sign matters; zero uses the positive-direction limit.
    const direction = width < 0 ? -1 : 1;

    return indices.map(x => {
      const scaled = (x - center) * direction;

      if (scaled > 0) {
        return amplitude;
      } else if (scaled === 0) {
        return amplitude / 2.0;
      } else {
        return 0;
      }
    });
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width } = this.params;
    const direction = width < 0 ? -1 : 1;
    const halfAmplitude = amplitude / 2.0;

    for (let i = 0; i < indices.length; i++) {
      const x = indices[i];
      const scaled = (x - center) * direction;

      if (scaled > 0) {
        outputBuffer[i] = amplitude;
      } else if (scaled === 0) {
        outputBuffer[i] = halfAmplitude;
      } else {
        outputBuffer[i] = 0;
      }
    }
  }

  // Zero width uses the positive-direction limit.
  getEquation(variables = ['x']) {
    return edgeEquation('STEP', variables[0], this.params, this.params.width || 1);
  }

  getLatexEquation(variables = ['x'], { formatNumber } = {}) {
    return edgeLatex('STEP', variables[0], this.params, this.params.width || 1, formatNumber);
  }

  /**
   * Get display name based on parameters
   * @returns {string}
   */
  getDisplayName() {
    return 'Step';
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {StepFunctionTerm1D}
   */
  static fromJSON(json) {
    return new StepFunctionTerm1D(json.params);
  }
}

/**
 * Step Exponential function term
 * Formula: A₀ × exp[-(x - x₀) / b₀] × STEP[x - x₀]
 * Models energy dissipation and transient responses in physical systems
 * Zero for x < x₀; A₀/2 at x₀; exponential decay from the right-hand limit A₀
 * Has finite area: ∫ A₀ × exp[-(x-x₀)/b₀] dx from x₀ to ∞ = A₀ × b₀
 */
export class StepExponentialFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('stepExponential', stepExponentialParameters(params));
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
   * Step exponential is unipolar: 0 before center, half amplitude at center,
   * and exponential decay from the right-hand limiting amplitude afterward.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0
      ? { min: 0, max: amplitude }
      : { min: amplitude, max: 0 };
  }

  /**
   * Returns true for asymmetric functions where the width handle should be positioned
   * at center+width (not center+width/2) and overlay extends from center to center+width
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
        type: 'number',
        default: 1.0,
        min: 1e-6,
        max: 1000,
        step: 0.1,
        unit: ''
      }
    ];
  }

  /**
   * Generate step exponential values at given indices
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of y-values
   */
  generate(indices) {
    const { amplitude, center, width } = this.params;

    return indices.map(x => {
      const dx = x - center;

      if (dx < 0) {
        return 0;
      } else if (dx === 0) {
        // Midpoint convention: STEP[0] = 1/2
        return amplitude / 2.0;
      } else {
        // exp[-(x - center) / width]
        return scaledExponential(amplitude, -dx / width);
      }
    });
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width } = this.params;
    const halfAmplitude = amplitude / 2.0;

    for (let i = 0; i < indices.length; i++) {
      const x = indices[i];
      const dx = x - center;

      if (dx < 0) {
        outputBuffer[i] = 0;
      } else if (dx === 0) {
        outputBuffer[i] = halfAmplitude;
      } else {
        // Dividing the distance avoids reciprocal overflow for tiny widths.
        outputBuffer[i] = scaledExponential(amplitude, -dx / width);
      }
    }
  }

  /**
   * Get equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const { amplitude, center, width } = this.params;
    const x = variables[0];

    // Format numbers


    let eq = '';

    // Amplitude prefix
    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    // Exponential with width
    eq += 'EXP[-';
    eq += center === 0 ? x : `(${fmtWithOffset(x, center, fmt)})`;
    eq += ` / ${fmt(width)}] × STEP[`;
    eq += fmtWithOffset(x, center, fmt);
    eq += ']';

    return eq;
  }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const { amplitude, center, width } = this.params;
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

    // Build center argument
    let centerArg;
    if (center === 0) {
      centerArg = x;
    } else {

      centerArg = `(${fmtWithOffset(x, center, fmt)})`;
    }

    // Decay length b: no π factor in either the samples or Easton's definition.
    latex += `\\exp\\left[-\\frac{${centerArg}}{${fmt(width)}}\\right] \\cdot \\mathrm{STEP}\\left[${centerArg}\\right]`;

    return latex;
  }

  /**
   * Get display name based on parameters
   * @returns {string}
   */
  getDisplayName() {
    return 'Step Exponential';
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {StepExponentialFunctionTerm1D}
   */
  static fromJSON(json) {
    return new StepExponentialFunctionTerm1D(json.params);
  }
}

/**
 * Signum function term
 * Formula: A₀ × SGN[(x - x₀) / b₀] = scaled sign of the argument (±A₀, or 0 at midpoint)
 * Matches SignalShow's SignumFunctionTerm1D
 * Note: Output ranges from -A₀ to +A₀
 */
export class SignumFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('signum', stepSignumParameters(params, 16));
  }

  /**
   * Returns true if this function oscillates between positive and negative values
   * @returns {boolean}
   */
  static isBipolar() {
    return true;
  }

  /**
   * Get the analytical min/max range of this function.
   * Signum is bipolar: -amplitude on one side, +amplitude on the other.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const absAmp = Math.abs(this.params.amplitude);
    return { min: -absAmp, max: absAmp };
  }

  /**
   * Returns true for asymmetric functions where the width handle should be positioned
   * at center+width (not center+width/2) and overlay extends from center to center+width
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
        setsBoundary: true,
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
        type: 'number',
        default: 16.0,
        min: -1000,
        max: 1000,
        step: 0.1,
        unit: ''
      }
    ];
  }

  /**
   * Generate signum values at given indices
   * @param {number[]} indices - Array of x-values scaled by amplitude
   * @returns {number[]} - Array of y-values
   */
  generate(indices) {
    const { amplitude, center, width } = this.params;
    // Only the width sign matters; zero uses the positive-direction limit.
    const direction = width < 0 ? -1 : 1;

    return indices.map(x => {
      const scaled = (x - center) * direction;

      if (scaled > 0) {
        return amplitude;
      } else if (scaled === 0) {
        return 0;
      } else {
        return -amplitude;
      }
    });
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width } = this.params;
    const direction = width < 0 ? -1 : 1;
    const negAmplitude = -amplitude;

    for (let i = 0; i < indices.length; i++) {
      const x = indices[i];
      const scaled = (x - center) * direction;

      if (scaled > 0) {
        outputBuffer[i] = amplitude;
      } else if (scaled === 0) {
        outputBuffer[i] = 0;
      } else {
        outputBuffer[i] = negAmplitude;
      }
    }
  }

  getEquation(variables = ['x']) {
    return edgeEquation('SGN', variables[0], this.params, this.params.width || 1);
  }

  getLatexEquation(variables = ['x'], { formatNumber } = {}) {
    return edgeLatex('SGN', variables[0], this.params, this.params.width || 1, formatNumber);
  }

  /**
   * Get display name based on parameters
   * @returns {string}
   */
  getDisplayName() {
    return 'Signum';
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {SignumFunctionTerm1D}
   */
  static fromJSON(json) {
    return new SignumFunctionTerm1D(json.params);
  }
}

/**
 * Stairstep function term
 * Formula: A₀ × floor[(x - x₀ + b) / (2b)]
 * Produces discrete steps of height A₀ at intervals of 2b
 */
export class StairstepFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('stairstep', stairstepParameters(params));
  }

  static isBipolar() {
    return true; // Can produce negative values
  }

  /**
   * Get the analytical min/max range of this function.
   * Stairstep formula: A × floor[(x - x₀ + b) / (2b)]
   * Evaluate endpoints on the caller's finite coordinate domain.
   * @param {number} dimension - Signal dimension (sample count)
   * @returns {{min: number, max: number}}
   */
  getRange(dimension = 256, domain = sampleDomain1D(dimension)) {
    const { amplitude, center, width } = this.params;
    const { min: xMin, max: xMax } = domain;
    if (amplitude === 0) return { min: 0, max: 0 };
    const stepAtXMin = stairstepValue(xMin, center, width, amplitude);
    const stepAtXMax = stairstepValue(xMax, center, width, amplitude);
    return {
      min: Math.min(stepAtXMin, stepAtXMax),
      max: Math.max(stepAtXMin, stepAtXMax)
    };
  }

  static isFullWidthSymmetric() {
    return true; // Width represents half step width
  }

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
        unit: '',
        description: 'Height of each step.'
      },
      {
        name: 'center',
        label: 'x_0',
        type: 'number',
        default: 0.0,
        min: -1000,
        max: 1000,
        step: 1.0,
        unit: '',
        description: 'Position of the zero-step center.'
      },
      {
        name: 'width',
        displayName: 'Half Step Width',
        label: 'b',
        type: 'number',
        default: 16.0,
        min: 0.1,
        max: 1000,
        step: 1.0,
        unit: '',
        description: 'Half-width of each step. Total step width is 2b.'
      }
    ];
  }

  generate(indices) {
    const { amplitude, center, width } = this.params;
    if (amplitude === 0) return indices.map(() => 0);
    return indices.map(x => stairstepValue(x, center, width, amplitude));
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width } = this.params;
    if (amplitude === 0) {
      outputBuffer.fill(0, 0, indices.length);
      return;
    }
    for (let i = 0; i < indices.length; i++) {
      outputBuffer[i] = stairstepValue(indices[i], center, width, amplitude);
    }
  }

  getEquation(variables = ['x']) {
    const { amplitude, center, width } = this.params;
    const offset = fmtWithOffset(variables[0], center, fmt);
    const denominator = width === 1 ? '2' : `(2 × ${fmt(width)})`;
    const prefix = amplitude === 1 ? '' : `${fmt(amplitude)} × `;
    return `${prefix}floor[(${offset}) / ${denominator} + 1/2]`;
  }

  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const { amplitude, center, width } = this.params;
    const offset = fmtWithOffset(variables[0], center, formatNumber);
    const scale = formatNumber(width);
    // Keep 2b symbolic: multiplying a finite large width by 2 can overflow.
    const denominator = width === 1 ? '2' : `2 \\cdot ${width < 0 ? `(${scale})` : scale}`;
    const prefix = amplitude === 1 ? '' : amplitude === -1 ? '-' : `${formatNumber(amplitude)} \\cdot `;
    return `${prefix}\\left\\lfloor \\frac{${offset}}{${denominator}} + \\frac{1}{2} \\right\\rfloor`;
  }

  getDisplayName() {
    return 'Stairstep';
  }

  static fromJSON(json) {
    return new StairstepFunctionTerm1D(json.params);
  }
}

/**
 * Double Slit function term
 * Closed-aperture union: A₀ inside either slit, zero outside.
 * Two identical rectangular slits symmetrically placed about center
 */
export class DoubleSlitFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('double-slit', doubleSlitParameters(params));
  }

  static isBipolar() {
    return false;
  }

  /**
   * Get the analytical min/max range of this function.
   * Double slit is unipolar: 0 outside slits, amplitude inside.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0
      ? { min: 0, max: amplitude }
      : { min: amplitude, max: 0 };
  }

  static isFullWidthSymmetric() {
    return true;
  }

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
        unit: '',
        description: 'Height (transmission) of both slits.'
      },
      {
        name: 'center',
        label: 'x_0',
        type: 'number',
        default: 0.0,
        min: -1000,
        max: 1000,
        step: 1.0,
        unit: '',
        description: 'Midpoint between the two slits.'
      },
      {
        name: 'width',
        displayName: 'Half-Separation',
        label: 'd',
        type: 'number',
        default: 32.0,
        min: 0,
        max: 1000,
        step: 1.0,
        unit: '',
        description: 'Distance from the midpoint to either slit center. A value of 4 places the centers 8 units apart.'
      },
      {
        name: 'slitWidth',
        displayName: 'Slit Width',
        label: 'w',
        type: 'number',
        default: 8.0,
        min: 0.1,
        max: 1000,
        step: 1.0,
        unit: '',
        description: 'Width of each individual slit.'
      }
    ];
  }

  generate(indices) {
    const { amplitude, center, width, slitWidth } = this.params;
    const halfSlitWidth = slitWidth / 2;

    return indices.map(x => {
      // Left slit centered at center - width
      const leftDist = Math.abs(x - (center - width));
      const inLeftSlit = leftDist <= halfSlitWidth;

      // Right slit centered at center + width
      const rightDist = Math.abs(x - (center + width));
      const inRightSlit = rightDist <= halfSlitWidth;

      return (inLeftSlit || inRightSlit) ? amplitude : 0;
    });
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width, slitWidth } = this.params;
    const halfSlitWidth = slitWidth / 2;
    const leftCenter = center - width;
    const rightCenter = center + width;

    for (let i = 0; i < indices.length; i++) {
      const x = indices[i];
      // Left slit centered at center - width
      const leftDist = Math.abs(x - leftCenter);
      const inLeftSlit = leftDist <= halfSlitWidth;

      // Right slit centered at center + width
      const rightDist = Math.abs(x - rightCenter);
      const inRightSlit = rightDist <= halfSlitWidth;

      outputBuffer[i] = (inLeftSlit || inRightSlit) ? amplitude : 0;
    }
    return outputBuffer;
  }

  getEquation(variables = ['x']) {
    const {amplitude,center,width,slitWidth}=this.params;
    return `${fmt(amplitude)} if abs(abs(${fmtWithOffset(variables[0],center)}) - ${fmt(Math.abs(width))}) <= ${fmt(slitWidth/2)}; 0 otherwise`;
  }

  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const {amplitude,center,width,slitWidth}=this.params;
    const shifted=fmtWithOffset(variables[0],center,formatNumber);
    // The indicator is one on the closed union, even when the slits overlap.
    return `${formatNumber(amplitude)}\\,\\mathbf{1}_{\\left\\{\\left|\\left|${shifted}\\right|-${formatNumber(Math.abs(width))}\\right|\\le ${formatNumber(slitWidth/2)}\\right\\}}`;
  }

  getDisplayName() {
    return 'Double Slit';
  }

  static fromJSON(json) {
    return new DoubleSlitFunctionTerm1D(json.params);
  }
}
