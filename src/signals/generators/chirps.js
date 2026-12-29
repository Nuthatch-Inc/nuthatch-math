import { phaseOffsetText, phaseOffsetLatex } from './phaseEquation.js';
import { generatorWidth } from './generatorWidth.js';
import { fmt, fmtLatex, fmtWithOffset } from '../equationFormatting.js';
import { validatedChirpParams } from './chirpParameters.js';
import { createChirpCarrier } from './chirpCarrier.js';
import { createChirpPhase } from './chirpPhase.js';
/**
 * Chirp function generators (quadratic-phase sinusoids)
 *
 * These functions have instantaneous frequency that varies with time,
 * commonly used in radar, sonar, and signal processing applications.
 */

import { FunctionTerm1D } from '../FunctionTerm.js';


function chirpComponent(params, wave, samplingDomain) {
  const { amplitude, phase } = validatedChirpParams(params);
  const phaseAt = createChirpPhase(params, samplingDomain);
  const carrier = createChirpCarrier(phase, amplitude);
  return wave === Math.sin
    ? x => carrier(phaseAt(x)).imag
    : x => carrier(phaseAt(x)).real;
}

class ChirpFunctionTerm1D extends FunctionTerm1D {
  static carrier = Math.cos;

  constructor(type, params) {
    super(type, validatedChirpParams({
      amplitude: params.amplitude ?? 1,
      center: params.center ?? 0,
      width: generatorWidth(type, params.width),
      phase: params.phase ?? 0,
      exponent: params.exponent ?? 2,
    }));
  }

  static isBipolar() { return true; }
  static isFullWidthSymmetric() { return true; }
  getRange() {
    const magnitude = Math.abs(this.params.amplitude);
    return { min: -magnitude, max: magnitude };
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
        label: '\\alpha',
        type: 'number',
        default: 1.0,
        min: 0.01,
        max: 1000,
        step: 0.1,
        unit: ''
      },
      {
        name: 'phase',
        label: '\\phi_0',
        type: 'number',
        default: 0.0,
        min: -2 * Math.PI,
        max: 2 * Math.PI,
        step: Math.PI / 180,
        unit: '°'
      },
      {
        name: 'exponent',
        label: 'n',
        type: 'integer',
        default: 2.0,
        min: 1,
        max: 1000,
        step: 1,
        unit: ''
      }
    ];
  }

  generate(indices, samplingDomain) {
    return indices.map(chirpComponent(this.params, this.constructor.carrier, samplingDomain));
  }

  generateInto(indices, outputBuffer, samplingDomain) {
    const sample = chirpComponent(this.params, this.constructor.carrier, samplingDomain);
    for (let i = 0; i < indices.length; i++) outputBuffer[i] = sample(indices[i]);
  }
}

/**
 * Cosine Chirp function term (quadratic-phase sinusoid)
 * Formula: A₀ × cos[π((x - x₀) / α)^n + φ₀]
 * Where n is the phase exponent (typically 2 for Fresnel chirp)
 * Matches SignalShow's CosineChirpFunctionTerm1D
 */
export class CosineChirpFunctionTerm1D extends ChirpFunctionTerm1D {
  constructor(params = {}) {
    super('cosine-chirp', params);
  }

  /**
   * Get equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const { amplitude, center, width, phase, exponent } = validatedChirpParams(this.params);
    const shifted = fmtWithOffset(variables[0], center, fmt);
    const coordinate = width === 1 ? shifted : `(${shifted}) / ${fmt(width)}`;
    const power = exponent === 1 ? `(${coordinate})` : `(${coordinate})^${exponent}`;
    const argument = `π × ${power}${phaseOffsetText(phase)}`;
    const prefix = amplitude === 1 ? '' : `${fmt(amplitude)} × `;
    return `${prefix}cos[${argument}]`;
  }

  /**
   * Get display name based on parameters
   * @returns {string}
   */
  getDisplayName() {
    return 'Chirp (Cosine)';
  }

  /**
   * Get LaTeX equation representation
   * Formula: A₀ × cos[π((x - x₀) / α)^n + φ₀]
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string} LaTeX string
   */
  getLatexEquation(variables = ['x'], { formatNumber } = {}) {
    const fmt = formatNumber ?? fmtLatex;
    const { amplitude, center, width, phase, exponent } = validatedChirpParams(this.params);
    const x = variables[0];


    let latex = '';

    if (amplitude !== 1.0) {
      if (amplitude === -1.0) {
        latex += '-';
      } else {
        latex += `${fmt(amplitude)} \\cdot `;
      }
    }

    latex += '\\cos\\left[\\pi';

    // Build argument
    let arg = '';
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

    if (exponent !== 1) {
      latex += `\\left(${arg}\\right)^{${fmt(exponent)}}`;
    } else {
      latex += ` ${arg}`;
    }

    latex += phaseOffsetLatex(phase, formatNumber);

    latex += '\\right]';

    return latex;
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {CosineChirpFunctionTerm1D}
   */
  static fromJSON(json) {
    return new CosineChirpFunctionTerm1D(json.params);
  }
}

/**
 * Sine Chirp function term (quadratic-phase sinusoid)
 * Formula: A₀ × sin[π((x - x₀) / α)^n + φ₀]
 * Where n is the phase exponent (typically 2 for Fresnel chirp)
 * Matches SignalShow's SineChirpFunctionTerm1D
 */
export class SineChirpFunctionTerm1D extends ChirpFunctionTerm1D {
  static carrier = Math.sin;

  constructor(params = {}) {
    super('sine-chirp', params);
  }

  /**
   * Get equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const { amplitude, center, width, phase, exponent } = validatedChirpParams(this.params);
    const shifted = fmtWithOffset(variables[0], center, fmt);
    const coordinate = width === 1 ? shifted : `(${shifted}) / ${fmt(width)}`;
    const power = exponent === 1 ? `(${coordinate})` : `(${coordinate})^${exponent}`;
    const argument = `π × ${power}${phaseOffsetText(phase)}`;
    const prefix = amplitude === 1 ? '' : `${fmt(amplitude)} × `;
    return `${prefix}sin[${argument}]`;
  }

  /**
   * Get display name based on parameters
   * @returns {string}
   */
  getDisplayName() {
    return 'Chirp (Sine)';
  }

  /**
   * Get LaTeX equation representation
   * Formula: A₀ × sin[π((x - x₀) / α)^n + φ₀]
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string} LaTeX string
   */
  getLatexEquation(variables = ['x'], { formatNumber } = {}) {
    const fmt = formatNumber ?? fmtLatex;
    const { amplitude, center, width, phase, exponent } = validatedChirpParams(this.params);
    const x = variables[0];


    let latex = '';

    if (amplitude !== 1.0) {
      if (amplitude === -1.0) {
        latex += '-';
      } else {
        latex += `${fmt(amplitude)} \\cdot `;
      }
    }

    latex += '\\sin\\left[\\pi';

    // Build argument
    let arg = '';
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

    if (exponent !== 1) {
      latex += `\\left(${arg}\\right)^{${fmt(exponent)}}`;
    } else {
      latex += ` ${arg}`;
    }

    latex += phaseOffsetLatex(phase, formatNumber);

    latex += '\\right]';

    return latex;
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {SineChirpFunctionTerm1D}
   */
  static fromJSON(json) {
    return new SineChirpFunctionTerm1D(json.params);
  }
}

/**
 * Complex Chirp function term
 * Formula: A₀ × exp(i[π((x - x₀) / α)^n + φ₀])
 * Generates both cosine (real) and sine (imaginary) components
 * Matches SignalShow's ComplexChirpFunctionTerm1D
 */
export class ComplexChirpFunctionTerm1D extends ChirpFunctionTerm1D {
  constructor(params = {}) {
    super('complex-chirp', params);
  }

  static isComplex() { return true; }

  /**
   * Generate both real and imaginary parts of the complex chirp
   * @param {number[]} indices - Array of x-values
   * @returns {{real: number[], imag: number[]}} - Object with real and imaginary arrays
   */
  generateComplex(indices, samplingDomain) {
    const real = new Float64Array(indices.length);
    const imag = new Float64Array(indices.length);
    this.generateComplexInto(indices, real, imag, samplingDomain);
    return { real, imag };
  }

  generateComplexInto(indices, realBuffer, imagBuffer, samplingDomain) {
    const { amplitude, phase } = validatedChirpParams(this.params);
    const phaseAt = createChirpPhase(this.params, samplingDomain);
    const carrier = createChirpCarrier(phase, amplitude);
    for (let i = 0; i < indices.length; i++) {
      const wave = carrier(phaseAt(indices[i]));
      realBuffer[i] = wave.real;
      imagBuffer[i] = wave.imag;
    }
  }

  generateImaginary(indices, samplingDomain) {
    return indices.map(chirpComponent(this.params, Math.sin, samplingDomain));
  }

  /**
   * Get equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const { amplitude, center, width, phase, exponent } = validatedChirpParams(this.params);
    const shifted = fmtWithOffset(variables[0], center, fmt);
    const coordinate = width === 1 ? shifted : `(${shifted}) / ${fmt(width)}`;
    const power = exponent === 1 ? `(${coordinate})` : `(${coordinate})^${exponent}`;
    const argument = `π × ${power}${phaseOffsetText(phase)}`;
    const prefix = amplitude === 1 ? '' : `${fmt(amplitude)} × `;
    return `${prefix}exp(\\imagunit[${argument}])`;
  }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getLatexEquation(variables = ['x'], { formatNumber } = {}) {
    const fmt = formatNumber ?? fmtLatex;
    const { amplitude, center, width, phase, exponent } = validatedChirpParams(this.params);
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

    latex += '\\exp\\left(\\imagunit\\left[';

    // Build the argument: π((x - x₀)/α)^n + φ₀
    latex += '\\pi';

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

    if (exponent !== 1) {
      latex += `\\left(${arg}\\right)^{${fmt(exponent)}}`;
    } else {
      latex += ` ${arg}`;
    }

    latex += phaseOffsetLatex(phase, formatNumber);

    latex += '\\right]\\right)';

    return latex;
  }

  /**
   * Get display name based on parameters
   * @returns {string}
   */
  getDisplayName() {
    return 'Complex Chirp';
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {ComplexChirpFunctionTerm1D}
   */
  static fromJSON(json) {
    return new ComplexChirpFunctionTerm1D(json.params);
  }
}
