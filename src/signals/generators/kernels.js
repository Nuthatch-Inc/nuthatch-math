import { centeredNormalizedSinc, normalizedSinc, sincFromArgument } from '../sincKernel.js';
import { polynomialParameters } from './polynomialParameters.js';
import { besselParameters, validateBesselParameters } from './besselParameters.js';
import { lineValue, scaledExponential, scaledIntegerPower } from './scaledArithmetic.js';
import { generatorWidth } from './generatorWidth.js';
import { constantParameters } from './constantParameters.js';
import { sincParameters, sincFormMetadata } from './sincParameters.js';
import { gaussianParameters } from './gaussianParameters.js';
import { lorentzianParameters, lorentzianValue } from './lorentzianParameters.js';
import { fmt, fmtBoundary, fmtBoundaryLatex, fmtLatex, fmtWithOffset } from '../equationFormatting.js';
import { BESSEL_NONNEGATIVE_BOUNDS } from '../../math/besselRanges.js';
import { besselJ0, besselJ1, besselJn } from '../../math/bessel.js';

import { FunctionTerm1D } from '../FunctionTerm.js';

import { sampleDomain1D } from '../../grid.js';

/**
 * Gaussian function term
 * Formula: A₀ × exp(-π |(x - x₀) / b|^n), including real exponents n ≥ 1.
 * Matches SignalShow's GaussianFunctionTerm1D
 */
export class GaussianFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('gaussian', gaussianParameters(params));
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
   * Gaussian is unipolar: decays from amplitude at center to 0 at infinity.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0
      ? { min: 0, max: amplitude }
      : { min: amplitude, max: 0 };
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
        default: 16.0,
        min: 1e-6,
        max: 1000,
        step: 1.0,
        unit: ''
      },
      {
        name: 'exponent',
        label: 'n',
        type: 'number',
        default: 2,
        min: 1,
        max: 1000,
        step: 0.1,
        unit: ''
      }
    ];
  }

  /**
   * Generate Gaussian values at given indices
   * Textbook definition: A₀ × exp(-π|((x - x₀) / b₀)|^n)
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of y-values
   */
  generate(indices) {
    const { amplitude, center, width, exponent } = this.params;

    return indices.map(x => {
      const normalized = (x - center) / width;
      return scaledExponential(amplitude, -Math.PI * Math.pow(Math.abs(normalized), exponent));
    });
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width, exponent } = this.params;

    for (let i = 0; i < indices.length; i++) {
      const x = indices[i];
      const normalized = (x - center) / width;
      outputBuffer[i] = scaledExponential(amplitude, -Math.PI * Math.pow(Math.abs(normalized), exponent));
    }
  }

  /**
   * Get equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const { amplitude, center, width, exponent } = this.params;
    const x = variables[0];

    let eq = '';

    // Amplitude prefix
    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    // Main function
    eq += 'GAUS[';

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

    // Exponent
    if (exponent !== 2) {
      eq += `; ${fmt(exponent)}`;
    }

    eq += ']';

    return eq;
  }

  /**
   * Get LaTeX equation representation
   * Formula: A₀ × exp(-π|((x - x₀) / b₀)|^n)
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string} LaTeX string
   */
  getLatexEquation(variables = ['x'], { formatNumber = fmtLatex } = {}) {
    const fmt = formatNumber;
    const { amplitude, center, width, exponent } = this.params;
    const x = variables[0];

    // Helper to format numbers

    let latex = '';

    // Amplitude prefix
    if (amplitude !== 1.0) {
      if (amplitude === -1.0) {
        latex += '-';
      } else {
        latex += `${fmt(amplitude)} \\cdot `;
      }
    }

    // exp function
    latex += '\\exp\\left[-\\pi';

    // Build the argument: |((x - x₀) / b₀)|^n
    let arg = '';
    if (center === 0) {
      if (width === 1) {
        arg = `|${x}|`;
      } else {
        arg = `\\left|\\frac{${x}}{${fmt(width)}}\\right|`;
      }
    } else {

      if (width === 1) {
        arg = `|${fmtWithOffset(x, center, fmt)}|`;
      } else {
        arg = `\\left|\\frac{${fmtWithOffset(x, center, fmt)}}{${fmt(width)}}\\right|`;
      }
    }

    // Add exponent
    if (exponent === 2) {
      latex += `${arg}^{2}`;
    } else {
      latex += `${arg}^{${fmt(exponent)}}`;
    }

    latex += '\\right]';

    return latex;
  }

  /**
   * Get display name based on parameters
   * @returns {string}
   */
  getDisplayName() {
    return 'Gaussian';
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {GaussianFunctionTerm1D}
   */
  static fromJSON(json) {
    return new GaussianFunctionTerm1D(json.params);
  }
}

/**
 * Sinc function term (normalized by default; optional sin(u)/u convention)
 * Formula: A₀ × sin(π(x - x₀) / b) / (π(x - x₀) / b)
 * Matches SignalShow's SincFunctionTerm1D
 */
export class SincFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('sinc', sincParameters(params));
  }

  /**
   * Returns true if this function oscillates between positive and negative values
   * @returns {boolean}
   */
  static isBipolar() {
    return true;
  }

  static isFullWidthSymmetric() {
    return true;
  }

  /**
   * Get the analytical min/max range of this function.
   * Sinc oscillates with decaying sidelobes.
   * Max is amplitude at center. First negative sidelobe minimum is ~-0.217×amplitude.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    // First sidelobe minimum of sinc(x) = sin(πx)/(πx) is at x ≈ 1.43
    // Value there is approximately -0.217
    // Round outward so this bound contains the true minimum, -0.217233628211…
    const FIRST_SIDELOBE_FACTOR = -0.217233628212;
    const { amplitude } = this.params;
    // For positive amplitude: peak at +amplitude, sidelobe at -0.217*amplitude
    // For negative amplitude: peak at amplitude (neg), sidelobe at -0.217*amplitude (pos)
    const peak = amplitude;
    const sidelobe = FIRST_SIDELOBE_FACTOR * amplitude;
    return {
      min: Math.min(peak, sidelobe),
      max: Math.max(peak, sidelobe)
    };
  }

  /**
   * Get parameter metadata for UI
   * @returns {Array<Object>}
   */
  static getParameterMetadata() {
    return [
      sincFormMetadata(),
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
        default: 16.0,
        min: 0.1,
        max: 1000,
        step: 1.0,
        unit: ''
      }
    ];
  }

  /**
   * Generate sinc values at given indices
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of y-values
   */
  generate(indices) {
    const { amplitude, center, width, convention } = this.params;

    return indices.map(x => convention === 'normalized'
      ? amplitude * centeredNormalizedSinc(x, center, width)
      : sincFromArgument((x - center) / width, amplitude));
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width, convention } = this.params;
    for (let i = 0; i < indices.length; i++) {
      outputBuffer[i] = convention === 'normalized'
        ? amplitude * centeredNormalizedSinc(indices[i], center, width)
        : sincFromArgument((indices[i] - center) / width, amplitude);
    }
  }

  /**
   * Get equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const { amplitude, center, width, convention } = this.params;
    const x = variables[0];

    let eq = '';

    // Amplitude prefix
    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    // Main function
    eq += convention === 'unnormalized' ? 'sincᵤ[' : 'SINC[';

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
   * Formula: A₀ × sin(π(x - x₀) / b) / (π(x - x₀) / b)
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string} LaTeX string
   */
  getLatexEquation(variables = ['x'], { formatNumber = fmtLatex } = {}) {
    const fmt = formatNumber;
    const { amplitude, center, width, convention } = this.params;
    const x = variables[0];

    // Helper to format numbers

    let latex = '';

    // Amplitude prefix
    if (amplitude !== 1.0) {
      if (amplitude === -1.0) {
        latex += '-';
      } else {
        latex += `${fmt(amplitude)} \\cdot `;
      }
    }

    // Both definitions share the removable origin; the selected convention
    // determines whether the argument includes π.
    const factor = convention === 'unnormalized' ? '' : '\\pi';
    let argContent = '';
    if (center === 0) {
      if (width === 1) {
        argContent = `${factor} ${x}`;
      } else {
        argContent = `\\frac{${factor} ${x}}{${fmt(width)}}`;
      }
    } else {

      if (width === 1) {
        argContent = `${factor}(${fmtWithOffset(x, center, fmt)})`;
      } else {
        argContent = `\\frac{${factor}(${fmtWithOffset(x, center, fmt)})}{${fmt(width)}}`;
      }
    }

    // Sinc = sin[arg] / arg
    latex += `\\frac{\\sin\\left[${argContent}\\right]}{${argContent}}`;

    return latex;
  }

  /**
   * Get display name based on parameters
   * @returns {string}
   */
  getDisplayName() {
    return 'Sinc';
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {SincFunctionTerm1D}
   */
  static fromJSON(json) {
    return new SincFunctionTerm1D(json.params);
  }
}

/**
 * Sinc Squared function term
 * Formula: A₀ × [SINC((x - x₀) / b₀)]²
 * Non-negative for positive amplitude; smooth behavior near zeros
 */
export class SincSquaredFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('sinc-squared', sincParameters(params, 16));
  }

  /**
   * Returns true if this function oscillates between positive and negative values
   * @returns {boolean}
   */
  static isBipolar() {
    return false; // The profile keeps one sign, determined by amplitude.
  }

  static isFullWidthSymmetric() {
    return true;
  }

  /**
   * Get the analytical min/max range of this function.
   * Sinc² is unipolar: ranges from 0 (at zeros of sinc) to amplitude.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0
      ? { min: 0, max: amplitude }
      : { min: amplitude, max: 0 };
  }

  /**
   * Get parameter metadata for UI
   * @returns {Array<Object>}
   */
  static getParameterMetadata() {
    return [
      sincFormMetadata('sinc-squared'),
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
        default: 16.0,
        min: 0.1,
        max: 1000,
        step: 1.0,
        unit: ''
      }
    ];
  }

  /**
   * Generate sinc² values at given indices
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of y-values
   */
  generate(indices) {
    const { amplitude, center, width, convention } = this.params;

    return indices.map(x => {
      const sinc = convention === 'normalized'
        ? centeredNormalizedSinc(x, center, width) : sincFromArgument((x - center) / width);
      return amplitude * sinc * sinc;
    });
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width, convention } = this.params;
    for (let i = 0; i < indices.length; i++) {
      const sinc = convention === 'normalized'
        ? centeredNormalizedSinc(indices[i], center, width) : sincFromArgument((indices[i] - center) / width);
      outputBuffer[i] = amplitude * sinc * sinc;
    }
  }

  /**
   * Get equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const { amplitude, center, width, convention } = this.params;
    const x = variables[0];

    let eq = '';

    // Amplitude prefix
    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    // Main function with ² exponent
    eq += convention === 'unnormalized' ? 'sincᵤ²[' : 'SINC²[';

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
   * Formula: A₀ × sinc²[(x - x₀)/b₀]
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string} LaTeX string
   */
  getLatexEquation(variables = ['x'], { formatNumber = fmtLatex } = {}) {
    const { amplitude } = this.params;
    const fraction = new SincFunctionTerm1D({ ...this.params, amplitude: 1 }).getLatexEquation(variables, { formatNumber });
    const prefix = amplitude === 1 ? '' : `${formatNumber(amplitude)} \\cdot `;
    return `${prefix}\\left(${fraction}\\right)^2`;
  }

  /**
   * Get display name based on parameters
   * @returns {string}
   */
  getDisplayName() {
    return 'Sinc²';
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {SincSquaredFunctionTerm1D}
   */
  static fromJSON(json) {
    return new SincSquaredFunctionTerm1D(json.params);
  }
}

// Keep π out of the argument until after reduction. In particular J½(πu)
// = √(2u) sinc(u) vanishes exactly at every nonnegative integer sample.
function sampledBessel(x, { amplitude, center, width, exponent, argument }) {
  const delta = x - center;
  const u = (argument === 'radial' ? Math.abs(delta) : delta) / width;
  if (exponent === .5) {
    if (u < 0) return NaN; // The continuation is imaginary.
    return amplitude * (Math.SQRT2 * Math.sqrt(u) * normalizedSinc(u));
  }
  return amplitude * besselJn(exponent, Math.PI * u);
}

/** Bessel function of the first kind for signed and radial arguments. */
export class BesselFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('bessel', besselParameters(params));
  }

  /**
   * Returns true if this function oscillates between positive and negative values
   * @returns {boolean}
   */
  static isBipolar() {
    return true; // Bessel functions oscillate
  }

  /**
   * Get the analytical min/max range of this function.
   * Uses first-extremum bounds and parity for integer orders 0–100.
   * On nonnegative arguments, the first positive peak exceeds the negative trough.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude, exponent, argument, width } = validateBesselParameters(this.params);
    const order = exponent;

    // Signed odd orders attain both signs of the first peak; radial mode mirrors the positive argument.
    // The extrema table covers integer orders. For positive half-integers
    // use the conservative bound |Jn| <= 1 on the real domain.
    const bounds = BESSEL_NONNEGATIVE_BOUNDS[order];
    const rawMax = bounds?.[1] ?? 1;
    const rawMin = argument === 'signed' && order % 2 === 1 ? -rawMax : bounds?.[0] ?? -1;
    const sign = argument === 'radial' && width < 0 && order % 2 === 1 ? -1 : 1;

    // Apply amplitude scaling (handles negative amplitude)
    const scaledMin = sign * amplitude * rawMin;
    const scaledMax = sign * amplitude * rawMax;

    return {
      min: Math.min(scaledMin, scaledMax),
      max: Math.max(scaledMin, scaledMax)
    };
  }

  /**
   * Get parameter metadata for UI
   * @returns {Array<Object>}
   */
  static getParameterMetadata() {
    return [
      {
        name: 'argument', displayName: 'Argument', label: '\\text{Argument}',
        type: 'enum', default: 'signed',
        options: [
          { value: 'signed', label: 'Signed' },
          { value: 'radial', label: 'Symmetric / radial' },
        ],
        description: 'Signed uses x − center. For half-integer orders choose Symmetric / radial to see both sides of the center. Even integer orders agree in both modes.',
      },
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
        default: 32.0,
        min: 1e-6,
        max: 1000,
        step: 1.0,
        unit: ''
      },
      {
        name: 'exponent',
        displayName: 'Order',
        label: 'n',
        type: 'number',
        multipleOf: 0.5,
        description: 'Integer or half-integer order. Half-integer orders require a nonnegative argument.',
        default: 0,
        min: 0,
        max: 100,
        step: 0.5,
        unit: ''
      }
    ];
  }

  // Public scalar helpers share the same definitions as native 2D optics.
  static besselJ0(x) { return besselJ0(x); }
  static besselJ1(x) { return besselJ1(x); }
  static besselJn(n, x) { return besselJn(n, x); }

  /**
   * Generate Bessel function values at given indices
   * Formula: A₀ × J_n(π(x - x₀)/b₀), optionally using |x - x₀|
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of y-values
   */
  generate(indices) {
    const params = validateBesselParameters(this.params);
    return indices.map(x => sampledBessel(x, params));
  }

  generateInto(indices, outputBuffer) {
    const params = validateBesselParameters(this.params);
    for (let i = 0; i < indices.length; i++) {
      outputBuffer[i] = sampledBessel(indices[i], params);
    }
  }

  /**
   * Get equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const { amplitude, center, width, exponent, argument } = validateBesselParameters(this.params);
    const shifted = fmtWithOffset(variables[0], center, fmt);
    const numerator = argument === 'radial' ? `|${shifted}|` : `(${shifted})`;
    const coordinate = width === 1 ? numerator : `${numerator} / ${fmt(width)}`;
    return `${amplitude === 1 ? '' : `${fmt(amplitude)} × `}J${exponent}[π × (${coordinate})]`;
  }

  /**
   * Get LaTeX equation representation
   * Formula: A₀ × J_n(π(x - x₀)/b₀), optionally using |x - x₀|
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string} LaTeX string
   */
  getLatexEquation(variables = ['x'], { formatNumber = fmtLatex } = {}) {
    const fmt = formatNumber;
    const { amplitude, center, width, exponent, argument } = validateBesselParameters(this.params);
    const x = variables[0];
    const order = exponent;


    let latex = '';

    if (amplitude !== 1.0) {
      if (amplitude === -1.0) {
        latex += '-';
      } else {
        latex += `${fmt(amplitude)} \\cdot `;
      }
    }

    // Bessel function J_n
    latex += `J_{${order}}\\left(\\pi`;

    const shifted = fmtWithOffset(x, center, fmt);
    const numerator = argument === 'radial' ? `\\left|${shifted}\\right|` : `\\left(${shifted}\\right)`;
    latex += width === 1 ? ` ${numerator}` : `\\frac{${numerator}}{${fmt(width)}}`;

    latex += '\\right)';

    return latex;
  }

  /**
   * Get display name based on parameters
   * @returns {string}
   */
  getDisplayName() {
    const { exponent } = this.params;
    return `Bessel J${exponent}`;
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {BesselFunctionTerm1D}
   */
  static fromJSON(json) {
    return new BesselFunctionTerm1D(json.params);
  }
}

// Evaluate the even series directly near the removable singularity.
// The first omitted term is smaller than 1.1e-17 at z = 1/8.
function sampledBesinc(x, center, width, factor, amplitude) {
  const delta = x - center;
  const u = Number.isFinite(delta) ? delta / width : x / width - center / width;
  const z = factor * Math.abs(u);
  if (z < 1 / 8) {
    const t = z * z;
    const series = 1 + t * (-1 / 8 + t * (1 / 192 + t * (-1 / 9216 + t / 737280)));
    if (z <= 1 / 16) return amplitude * series;
    // Blend the overlapping approximations so the transition has no jump.
    const weight = 16 * z - 1;
    return amplitude * (series + weight * (2 * besselJ1(z) / z - series));
  }
  // With an overflowing argument the unit profile's z^(-3/2) envelope
  // is already below the smallest representable sample.
  if (z === Infinity) return 0;
  const numerator = 2 * besselJ1(z);
  return z > 1 ? (amplitude / z) * numerator : amplitude * (numerator / z);
}

/**
 * Besinc (Sombrero/Jinc) function term
 * Formula: A₀ × 2J₁(π|x - x₀|/b₀) / (π|x - x₀|/b₀)
 * Normalized form ensures besinc(0) = 1
 * 2D analog of sinc function, describes diffraction from circular apertures
 * Matches SignalShow's BesincFunctionTerm1D
 */
export class BesincFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('besinc', sincParameters(params, 32));
  }

  /**
   * Returns true if this function oscillates between positive and negative values
   * @returns {boolean}
   */
  static isBipolar() {
    return true; // Oscillates with decaying sidelobes
  }

  /**
   * Get the analytical min/max range of this function.
   * Besinc (2J₁(x)/x) oscillates with decaying sidelobes.
   * Max is amplitude at center. First negative sidelobe minimum is ~-0.132×amplitude.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    // First sidelobe minimum of besinc = 2J₁(x)/x is approximately -0.132
    const FIRST_SIDELOBE_FACTOR = -0.132280;
    const { amplitude } = this.params;
    // For positive amplitude: peak at +amplitude, sidelobe at -0.132*amplitude
    // For negative amplitude: peak at amplitude (neg), sidelobe at -0.132*amplitude (pos)
    const peak = amplitude;
    const sidelobe = FIRST_SIDELOBE_FACTOR * amplitude;
    return {
      min: Math.min(peak, sidelobe),
      max: Math.max(peak, sidelobe)
    };
  }

  /**
   * Get parameter metadata for UI
   * @returns {Array<Object>}
   */
  static getParameterMetadata() {
    return [
      sincFormMetadata('besinc'),
      {
        name: 'amplitude',
        label: 'A_0',
        type: 'number',
        default: 1.0,
        min: -1000,
        max: 1000,
        step: 0.1,
        description: 'Scale factor; peak height at center'
      },
      {
        name: 'center',
        label: 'x_0',
        type: 'number',
        default: 0.0,
        min: -1000,
        max: 1000,
        step: 0.1,
        description: 'Translation parameter; location of main lobe peak'
      },
      {
        name: 'width',
        label: 'b_0',
        type: 'number',
        default: 32.0,
        min: 0.001,
        max: 1000,
        step: 0.1,
        description: 'Scaling parameter controlling zero-crossing spacing'
      }
    ];
  }

  /**
   * Generate function values for given x indices
   * @param {Array<number>} indices - Array of x values
   * @returns {Array<number>} Array of function values
   */
  generate(indices) {
    const result = new Array(indices.length);
    this.generateInto(indices, result);
    return result;
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width, convention } = this.params;
    const factor = convention === 'unnormalized' ? 1 : Math.PI;
    for (let i = 0; i < indices.length; i++) {
      outputBuffer[i] = sampledBesinc(indices[i], center, width, factor, amplitude);
    }
  }

  /**
   * Get equation representation
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const { amplitude, center, width, convention } = this.params;

    // Format: A₀·SOMB[(x-x₀)/b₀]
    const ampStr = amplitude === 1.0 ? '' : `${fmt(amplitude)}×`;
    const centerStr = center === 0.0 ? variables[0] : `(${fmtWithOffset(variables[0], center)})`;
    const widthStr = width === 1.0 ? centerStr : `${centerStr}/${fmt(width)}`;

    return `${ampStr}${convention === 'unnormalized' ? 'SOMBᵤ' : 'SOMB'}[${widthStr}]`;
  }

  /**
   * Get LaTeX equation representation
   * Formula: A₀ × 2J₁(π|x - x₀|/b₀) / (π|x - x₀|/b₀)
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string} LaTeX string
   */
  getLatexEquation(variables = ['x'], { formatNumber = fmtLatex } = {}) {
    const fmt = formatNumber;
    const { amplitude, center, width, convention } = this.params;
    const x = variables[0];

    // Helper to format numbers

    let latex = '';

    // Amplitude prefix
    if (amplitude !== 1.0) {
      if (amplitude === -1.0) {
        latex += '-';
      } else {
        latex += `${fmt(amplitude)} \\cdot `;
      }
    }

    // Build the argument for the besinc: π(x - x₀)/b₀
    const factor = convention === 'unnormalized' ? '' : '\\pi';
    let argContent = '';
    if (center === 0) {
      if (width === 1) {
        argContent = `${factor} ${x}`;
      } else {
        argContent = `\\frac{${factor} ${x}}{${fmt(width)}}`;
      }
    } else {

      if (width === 1) {
        argContent = `${factor}(${fmtWithOffset(x, center, fmt)})`;
      } else {
        argContent = `\\frac{${factor}(${fmtWithOffset(x, center, fmt)})}{${fmt(width)}}`;
      }
    }

    // Besinc = 2J₁[arg] / arg
    latex += `\\frac{2J_1\\left[${argContent}\\right]}{${argContent}}`;

    return latex;
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {BesincFunctionTerm1D}
   */
  static fromJSON(json) {
    return new BesincFunctionTerm1D(json.params);
  }
}

/**
 * Lorentzian (Cauchy) function term
 * Also known as the Breit-Wigner or Cauchy distribution.
 * Standard form: LOR[x] = 2/(1 + (2πx)²) with unit area.
 *
 * Implementation follows Java SignalShow:
 *   quantity = 2π(x - x₀)/α
 *   f(x) = A₀/(1 + quantity²) = (A₀/2) LOR[(x-x₀)/α]
 */
export class LorentzianFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('lorentzian', lorentzianParameters(params));
  }

  /**
   * Get parameter metadata
   * @returns {Array<Object>}
   */
  static getParameterMetadata() {
    return [
      {
        name: 'amplitude',
        label: 'A_0',
        type: 'number',
        default: 1.0,
        min: -100000,
        max: 100000,
        step: 0.1,
        description: 'Peak amplitude at center'
      },
      {
        name: 'center',
        label: 'x_0',
        type: 'number',
        default: 0.0,
        min: -100000,
        max: 100000,
        step: 1.0,
        description: 'Center location (peak position)'
      },
      {
        name: 'width',
        label: '\\alpha',
        type: 'number',
        default: 32.0,
        min: 0.0001,
        max: 100000,
        step: 1.0,
        description: 'Width parameter (FWHM = α/π)'
      }
    ];
  }

  /**
   * Get the analytical min/max range of this function.
   * Lorentzian is unipolar: decays from amplitude at center to 0 at infinity.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0
      ? { min: 0, max: amplitude }
      : { min: amplitude, max: 0 };
  }

  /**
   * Generate function values
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of function values
   */
  generate(indices) {
    const { amplitude, center, width } = this.params;

    return indices.map(x => lorentzianValue(amplitude, (x - center) / width));
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width } = this.params;
    for (let i = 0; i < indices.length; i++) {
      outputBuffer[i] = lorentzianValue(amplitude, (indices[i] - center) / width);
    }
  }

  /**
   * Get equation string representation
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const { amplitude, center, width } = this.params;
    const x = variables[0];
    const displacement = center === 0 ? x : `(${fmtWithOffset(x, center)})`;
    const quantity = width === 1 ? `2π × ${displacement}` : `(2π × ${displacement}) / ${fmt(width)}`;
    // Explicit formula avoids ambiguity with Easton's unit-area LOR symbol.
    return `${fmt(amplitude)} / (1 + (${quantity})^2)`;
  }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getLatexEquation(variables = ['x'], { formatNumber = fmtLatex } = {}) {
    const fmt = formatNumber;
    const { amplitude, center, width } = this.params;
    const x = variables[0];


    // Build the argument for the denominator: 2π(x - x₀) / α
    let arg;
    if (center === 0) {
      if (width === 1) {
        arg = `2\\pi ${x}`;
      } else {
        arg = `\\frac{2\\pi ${x}}{${fmt(width)}}`;
      }
    } else {

      if (width === 1) {
        arg = `2\\pi(${fmtWithOffset(x, center, fmt)})`;
      } else {
        arg = `\\frac{2\\pi(${fmtWithOffset(x, center, fmt)})}{${fmt(width)}}`;
      }
    }

    // Formula: A₀ / (1 + (2π(x-x₀)/α)²)
    return `\\frac{${fmt(amplitude)}}{1 + \\left(${arg}\\right)^{2}}`;
  }

  /**
   * Get display name
   * @returns {string}
   */
  getDisplayName() {
    return 'Lorentzian';
  }

  /**
   * Check if function is bipolar
   * @returns {boolean}
   */
  static isBipolar() {
    return false; // Always positive for positive amplitude
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {LorentzianFunctionTerm1D}
   */
  static fromJSON(json) {
    return new LorentzianFunctionTerm1D(json.params);
  }
}

/**
 * Zero function term
 * Formula: 0 for all x
 * Matches SignalShow's ZeroFunctionTerm1D
 */
export class ZeroFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('zero', {});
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
   * Zero is constant 0 - returns true range. Rendering code adds padding if needed.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    return { min: 0, max: 0 };
  }

  /**
   * Get parameter metadata for UI
   * @returns {Array<Object>}
   */
  static getParameterMetadata() {
    return []; // No parameters
  }

  /**
   * Generate zero values at given indices
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of zeros
   */
  generate(indices) {
    return new Array(indices.length).fill(0);
  }

  generateInto(indices, outputBuffer) {
    for (let i = 0; i < indices.length; i++) {
      outputBuffer[i] = 0;
    }
  }

  /**
   * Get equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const x = variables[0];
    return `0[${x}]`;
  }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getLatexEquation(variables = ['x']) {
    return '0';
  }

  /**
   * Get display name based on parameters
   * @returns {string}
   */
  getDisplayName() {
    return 'Zero';
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {ZeroFunctionTerm1D}
   */
  static fromJSON(json) {
    return new ZeroFunctionTerm1D(json.params);
  }
}

/**
 * Constant function term
 * Formula: A₀ for all x
 * Matches SignalShow's ConstantFunctionTerm1D
 */
export class ConstantFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('constant', constantParameters(params));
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
   * Constant is A₀ everywhere - returns true range. Rendering code adds padding if needed.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude } = this.params;
    return {
      min: amplitude,
      max: amplitude
    };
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
        min: -100000,
        max: 100000,
        step: 0.1,
        unit: ''
      }
    ];
  }

  /**
   * Generate constant values at given indices
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of constant values
   */
  generate(indices) {
    const { amplitude } = this.params;
    return new Array(indices.length).fill(amplitude);
  }

  generateInto(indices, outputBuffer) {
    const { amplitude } = this.params;
    for (let i = 0; i < indices.length; i++) {
      outputBuffer[i] = amplitude;
    }
  }

  /**
   * Get equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const { amplitude } = this.params;
    // Just return the constant value - no need for "1[x]" notation
    return fmt(amplitude);
  }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getLatexEquation(variables = ['x'], { formatNumber = fmtLatex } = {}) {
    const fmt = formatNumber;
    const { amplitude } = this.params;


    return fmt(amplitude);
  }

  /**
   * Get display name based on parameters
   * @returns {string}
   */
  getDisplayName() {
    return 'Constant';
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {ConstantFunctionTerm1D}
   */
  static fromJSON(json) {
    return new ConstantFunctionTerm1D(json.params);
  }
}

/**
 * Complex Constant function term
 * Formula: f(x) = A₀ + i·A₁
 * A constant complex value across all x
 * Only visible in complex mode
 */
export class ComplexConstantFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('complex-constant', constantParameters(params, true));
  }

  /**
   * Returns true if this function oscillates between positive and negative values
   * @returns {boolean}
   */
  static isBipolar() {
    return false;
  }

  /**
   * Returns true if this function is complex-valued
   * @returns {boolean}
   */
  static isComplex() {
    return true;
  }

  getComplexRange() {
    const { amplitudeReal, amplitudeImag } = this.params;
    return { min: Math.min(amplitudeReal, amplitudeImag), max: Math.max(amplitudeReal, amplitudeImag) };
  }

  getComponentRanges() {
    const { amplitudeReal, amplitudeImag } = this.params;
    return { real: { min: amplitudeReal, max: amplitudeReal }, imag: { min: amplitudeImag, max: amplitudeImag } };
  }

  /**
   * Get the analytical min/max range of the real part.
   * Complex constant real part is amplitudeReal everywhere. Include 10% padding.
   * @returns {{min: number, max: number}}
   */

  getRange() {
    const { amplitudeReal } = this.params;
    const padding = Math.abs(amplitudeReal) > 1e-10 ? Math.abs(amplitudeReal) * 0.1 : 1.0;
    return {
      min: amplitudeReal - padding,
      max: amplitudeReal + padding
    };
  }

  /**
   * Get parameter metadata for UI
   * @returns {Array<Object>}
   */
  static getParameterMetadata() {
    return [
      {
        name: 'amplitudeReal',
        label: 'A_0',
        type: 'number',
        default: 1.0,
        min: -100000,
        max: 100000,
        step: 0.1,
        unit: ''
      },
      {
        name: 'amplitudeImag',
        label: 'A_1',
        type: 'number',
        default: 0.0,
        min: -100000,
        max: 100000,
        step: 0.1,
        unit: ''
      }
    ];
  }

  /**
   * Generate the REAL part of the complex constant
   * This is used when the function appears in partA (real part) in complex mode
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of constant values (A₀)
   */
  generate(indices) {
    const { amplitudeReal } = this.params;
    return new Array(indices.length).fill(amplitudeReal);
  }

  generateInto(indices, outputBuffer) {
    const { amplitudeReal } = this.params;
    for (let i = 0; i < indices.length; i++) {
      outputBuffer[i] = amplitudeReal;
    }
  }

  /**
   * Generate both real and imaginary parts of the complex constant
   * @param {number[]} indices - Array of x-values
   * @returns {{real: number[], imag: number[]}} - Object with real and imaginary arrays
   */
  generateComplex(indices) {
    const { amplitudeReal, amplitudeImag } = this.params;

    return {
      real: new Array(indices.length).fill(amplitudeReal),
      imag: new Array(indices.length).fill(amplitudeImag)
    };
  }

  /**
   * Generate complex constant directly into pre-allocated buffers (zero allocation)
   * @param {number[]} indices - Array of x-values
   * @param {Float64Array} realBuffer - Pre-allocated buffer for real part
   * @param {Float64Array} imagBuffer - Pre-allocated buffer for imaginary part
   */
  generateComplexInto(indices, realBuffer, imagBuffer) {
    const { amplitudeReal, amplitudeImag } = this.params;
    realBuffer.fill(amplitudeReal, 0, indices.length);
    imagBuffer.fill(amplitudeImag, 0, indices.length);
  }

  /**
   * Generate the IMAGINARY part of the complex constant
   * This is used when the function appears in partB (imaginary part) in complex mode
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of constant values (A₁)
   */
  generateImaginary(indices) {
    const { amplitudeImag } = this.params;
    return new Array(indices.length).fill(amplitudeImag);
  }

  /**
   * Get equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const { amplitudeReal, amplitudeImag } = this.params;

    // Special cases for cleaner formatting
    if (amplitudeImag === 0) {
      return fmt(amplitudeReal);
    }
    if (amplitudeReal === 0) {
      return `\\imagunit·${fmt(amplitudeImag)}`;
    }

    const sign = amplitudeImag >= 0 ? '+' : '-';
    return `${fmt(amplitudeReal)} ${sign} \\imagunit·${fmt(Math.abs(amplitudeImag))}`;
  }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getLatexEquation(variables = ['x'], { formatNumber = fmtLatex } = {}) {
    const fmt = formatNumber;
    const { amplitudeReal, amplitudeImag } = this.params;


    // Special cases for cleaner formatting
    if (amplitudeImag === 0) {
      return fmt(amplitudeReal);
    }
    if (amplitudeReal === 0) {
      if (amplitudeImag === 1) return '\\imagunit';
      if (amplitudeImag === -1) return '-\\imagunit';
      return `${fmt(amplitudeImag)}\\imagunit`;
    }

    const sign = amplitudeImag >= 0 ? '+' : '-';
    const imagPart = Math.abs(amplitudeImag) === 1 ? '\\imagunit' : `${fmt(Math.abs(amplitudeImag))}\\imagunit`;
    return `${fmt(amplitudeReal)} ${sign} ${imagPart}`;
  }

  /**
   * Get display name based on parameters
   * @returns {string}
   */
  getDisplayName() {
    return 'Complex Constant';
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {ComplexConstantFunctionTerm1D}
   */
  static fromJSON(json) {
    return new ComplexConstantFunctionTerm1D(json.params);
  }
}

/**
 * Line function term
 * Formula: A₀ × (x - x₀) / b
 * Matches SignalShow's LineFunctionTerm1D
 */
export class LineFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('line', polynomialParameters(params, 'line'));
  }

  static isBipolar() {
    return true; // Can be negative on one side
  }

  /**
   * Get the analytical min/max range of this function.
   * Line formula: A × (x - x₀) / b
   * Compute endpoint values on the caller's actual coordinate domain.
   * @param {number} dimension - Signal dimension (sample count)
   * @param {{min: number, max: number}} domain - Coordinate bounds; defaults to centered samples
   * @returns {{min: number, max: number}}
   */
  getRange(dimension = 256, domain = sampleDomain1D(dimension)) {
    const { amplitude, center, width } = this.params;
    const { min: xMin, max: xMax } = domain;
    const valAtXMin = lineValue(xMin, amplitude, center, width);
    const valAtXMax = lineValue(xMax, amplitude, center, width);
    return {
      min: Math.min(valAtXMin, valAtXMax),
      max: Math.max(valAtXMin, valAtXMax)
    };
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
        description: 'Slope scaling factor. Line reaches A₀ at x₀ + b.'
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
        description: 'X-intercept where the line crosses zero.'
      },
      {
        name: 'width',
        displayName: 'Scale',
        label: 'b',
        type: 'number',
        default: 32.0,
        min: -1000,
        max: 1000,
        step: 1.0,
        unit: '',
        nonZero: true,
        description: 'Nonzero horizontal scale factor. Slope = A₀/b; negative scale reverses the slope.'
      }
    ];
  }

  generate(indices) {
    const { amplitude, center, width } = this.params;

    return indices.map(x => lineValue(x, amplitude, center, width));
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width } = this.params;

    for (let i = 0; i < indices.length; i++) {
      outputBuffer[i] = lineValue(indices[i], amplitude, center, width);
    }
  }

  // Rounding either polynomial in a difference can move an exact sampled zero.
  getEquation(variables = ['x']) {
    const { amplitude, center, width } = this.params;
    const x = variables[0];
    const fmt = fmtBoundary;
    let eq = '';

    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    if (center === 0 && width === 1) {
      eq += x;
    } else if (center === 0) {
      eq += `${x} / ${fmt(width)}`;
    } else if (width === 1) {
      eq += `(${fmtWithOffset(x, center, fmt)})`;
    } else {
      eq += `(${fmtWithOffset(x, center, fmt)}) / ${fmt(width)}`;
    }

    return eq;
  }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names
   * @returns {string}
   */
  getLatexEquation(variables = ['x'], { formatNumber = fmtBoundaryLatex } = {}) {
    const fmt = formatNumber;
    const { amplitude, center, width } = this.params;
    const x = variables[0];


    let latex = '';

    // Amplitude prefix
    if (amplitude !== 1.0) {
      if (amplitude === -1.0) {
        latex += '-';
      } else {
        latex += `${fmt(amplitude)} \\cdot `;
      }
    }

    // Build argument: (x - x₀)/b
    if (center === 0) {
      if (width === 1) {
        latex += x;
      } else {
        latex += `\\frac{${x}}{${fmt(width)}}`;
      }
    } else {

      if (width === 1) {
        latex += `(${fmtWithOffset(x, center, fmt)})`;
      } else {
        latex += `\\frac{${fmtWithOffset(x, center, fmt)}}{${fmt(width)}}`;
      }
    }

    return latex;
  }

  getDisplayName() {
    return 'Line';
  }

  static fromJSON(json) {
    return new LineFunctionTerm1D(json.params);
  }
}

class MonomialBase extends FunctionTerm1D {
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
        displayName: 'Scale',
        label: 'b',
        type: 'number',
        default: 32.0,
        min: 0.001,
        max: 1000,
        step: 1.0,
        unit: ''
      },
      {
        name: 'exponent',
        label: 'n',
        type: 'integer',
        default: 2,
        min: 0,
        max: 20,
        step: 1,
        unit: ''
      }
    ];
  }

  // Either polynomial reaches its extrema at the endpoints or the center.
  getRange(dimension = 256, domain = sampleDomain1D(dimension)) {
    const { amplitude, center, width, exponent } = this.params;
    const absolute = this.type === 'abs-monomial';
    const left = scaledIntegerPower(domain.min, amplitude, center, width, exponent, absolute);
    const right = scaledIntegerPower(domain.max, amplitude, center, width, exponent, absolute);
    const middle = exponent > 0 && center >= domain.min && center <= domain.max ? 0 : left;
    return { min: Math.min(left, middle, right), max: Math.max(left, middle, right) };
  }

  generate(indices) {
    const { amplitude, center, width, exponent } = this.params;
    const absolute = this.type === 'abs-monomial';
    return indices.map(x => scaledIntegerPower(x, amplitude, center, width, exponent, absolute));
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width, exponent } = this.params;
    const absolute = this.type === 'abs-monomial';
    for (let i = 0; i < indices.length; i++) {
      outputBuffer[i] = scaledIntegerPower(indices[i], amplitude, center, width, exponent, absolute);
    }
  }

  getEquation(variables = ['x']) {
    const variable = variables[0];
    const { amplitude, center, width, exponent } = this.params;
    const coefficient = amplitude === 1 ? '' : `${fmtBoundary(amplitude)} × `;
    if (exponent === 0) return coefficient + '1';

    let argument = fmtWithOffset(variable, center, fmtBoundary);
    if (width !== 1) {
      if (center !== 0) argument = `(${argument})`;
      argument += ` / ${fmtBoundary(width)}`;
    }
    if (exponent === 1) {
      return coefficient + (this.type === 'abs-monomial' ? `|${argument}|` : `(${argument})`);
    }
    const power = `[${argument}]^${exponent}`;
    return coefficient + (this.type === 'abs-monomial' ? `|${power}|` : power);
  }

  getLatexEquation(variables = ['x'], { formatNumber = fmtBoundaryLatex } = {}) {
    const variable = variables[0];
    const { amplitude, center, width, exponent } = this.params;
    let coefficient = '';
    if (amplitude === -1) coefficient = '-';
    else if (amplitude !== 1) coefficient = `${formatNumber(amplitude)} \\cdot `;
    if (exponent === 0) return coefficient + '1';

    let argument = fmtWithOffset(variable, center, formatNumber);
    if (width !== 1) argument = `\\frac{${argument}}{${formatNumber(width)}}`;
    if (this.type === 'abs-monomial') argument = `\\left|${argument}\\right|`;
    else if (exponent === 1) argument = `(${argument})`;
    else argument = `\\left(${argument}\\right)`;
    return coefficient + argument + (exponent === 1 ? '' : `^{${exponent}}`);
  }
}

/**
 * Monomial function term
 * Formula: A₀ × ((x - x₀) / b)^n
 * Power function with integer exponent
 */
export class MonomialFunctionTerm1D extends MonomialBase {
  constructor(params = {}) {
    super('monomial', polynomialParameters(params, 'monomial'));
  }

  static isBipolar() {
    return true; // Odd exponents produce negative values
  }

  getDisplayName() {
    const { exponent } = this.params;
    const n = exponent;
    const names = ['Constant', 'Linear', 'Quadratic', 'Cubic', 'Quartic', 'Quintic'];
    return names[n] || `Monomial (n=${n})`;
  }

  static fromJSON(json) {
    return new MonomialFunctionTerm1D(json.params);
  }
}

/**
 * Absolute Monomial function term
 * Formula: A₀ × |((x - x₀) / b)^n|
 * Absolute value of power function - always even symmetry
 */
export class AbsMonomialFunctionTerm1D extends MonomialBase {
  constructor(params = {}) {
    super('abs-monomial', polynomialParameters(params, 'abs-monomial'));
  }

  static isBipolar() {
    return false; // Always non-negative (assuming A₀ > 0)
  }

  getDisplayName() {
    return 'Abs Monomial';
  }

  static fromJSON(json) {
    return new AbsMonomialFunctionTerm1D(json.params);
  }
}
