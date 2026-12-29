import { windowParameters } from './windowParameters.js';
import { fmt, fmtCompactLatex, fmtWithOffset } from '../equationFormatting.js';
import { FunctionTerm1D } from '../FunctionTerm.js';

/**
 * Hamming Window function term
 * Formula: A₀ × (0.54 + 0.46·cos[π(x-x₀)/b]) for |x-x₀| ≤ |b|; zero outside.
 * Similar to Hann but with different coefficients for better sidelobe suppression
 */
export class HammingWindowFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('hamming-window', windowParameters(params, 'hamming-window'));
  }

  static isBipolar() {
    return false;
  }

  /**
   * Get the analytical min/max range of this function.
   * Hamming window is unipolar: ranges from 0 (outside window) to amplitude.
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
        displayName: 'Half Width',
        label: 'b',
        type: 'number',
        default: 32.0,
        min: 0.001,
        max: 1000,
        step: 1.0,
        unit: ''
      }
    ];
  }

  generate(indices) {
    const { amplitude, center, width } = this.params;
    const absWidth = Math.abs(width);

    return indices.map(x => {
      const u = (x - center) / absWidth;
      if (Math.abs(u) <= 1) {
        // Hamming: 0.54 + 0.46 × cos(πu)
        return amplitude * (0.54 + 0.46 * Math.cos(Math.PI * u));
      }
      return 0;
    });
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width } = this.params;
    const absWidth = Math.abs(width);

    for (let i = 0; i < indices.length; i++) {
      const x = indices[i];
      const u = (x - center) / absWidth;
      if (Math.abs(u) <= 1) {
        // Hamming: 0.54 + 0.46 × cos(πu)
        outputBuffer[i] = amplitude * (0.54 + 0.46 * Math.cos(Math.PI * u));
      } else {
        outputBuffer[i] = 0;
      }
    }
  }

  getEquation(variables = ['x']) {
    const { amplitude, center, width } = this.params;
    const x = variables[0];



    let eq = '';

    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    eq += 'HAMM[';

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
   * Formula: A₀ × (0.54 + 0.46·cos[π(x-x₀)/b])
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string} LaTeX string
   */
  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const { amplitude, center, width } = this.params;
    const offset = fmtWithOffset(variables[0], center, formatNumber);
    const scale = formatNumber(Math.abs(width));
    const argument = Math.abs(width) === 1
      ? (center === 0 ? ` ${variables[0]}` : `(${offset})`)
      : `\\frac{${offset}}{${scale}}`;
    const prefix = amplitude === 1 ? '' : amplitude === -1 ? '-' : `${formatNumber(amplitude)} \\cdot `;
    return `${prefix}\\begin{cases}0.54 + 0.46 \\cos\\left[\\pi${argument}\\right] & \\left|${offset}\\right| \\leq ${scale} \\\\ 0 & \\text{otherwise}\\end{cases}`;
  }

  getDisplayName() {
    return 'Hamming Window';
  }

  static fromJSON(json) {
    return new HammingWindowFunctionTerm1D(json.params);
  }
}

/**
 * Hann (Hanning) Window function term
 * Formula: A₀ × cos^n[π(x-x₀)/(2b)] × RECT[(x-x₀)/(2b)]
 * Also known as raised cosine window. With n=2, equivalent to 0.5×(1+cos[π(x-x₀)/b])
 * The exponent n controls the window shape: n=1 is half-cycle cosine, n=2 is standard Hann,
 * higher values produce smoother windows with smaller sidelobes but wider main lobes.
 */
export class HannWindowFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('hann-window', windowParameters(params, 'hann-window'));
  }

  static isBipolar() {
    return false;
  }

  /**
   * Get the analytical min/max range of this function.
   * Hann window is unipolar: ranges from 0 (outside window or at edges) to amplitude.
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
        displayName: 'Half Width',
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
        type: 'number',
        default: 2,
        min: 1,
        max: 10,
        step: 1,
        unit: ''
      }
    ];
  }

  generate(indices) {
    const { amplitude, center, width, exponent } = this.params;
    const absWidth = Math.abs(width);
    const n = exponent ?? 2;

    return indices.map(x => {
      const u = (x - center) / absWidth;
      if (Math.abs(u) < 1) {
        // Generalized Hann: cos^n(πu/2)
        // For n=2, this equals 0.5×(1+cos(πu)) via the identity cos²(θ) = 0.5(1+cos(2θ))
        const cosVal = Math.cos(Math.PI * u / 2);
        return amplitude * Math.pow(cosVal, n);
      }
      return 0;
    });
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width, exponent } = this.params;
    const absWidth = Math.abs(width);
    const n = exponent ?? 2;

    for (let i = 0; i < indices.length; i++) {
      const x = indices[i];
      const u = (x - center) / absWidth;
      if (Math.abs(u) < 1) {
        // Generalized Hann: cos^n(πu/2)
        const cosVal = Math.cos(Math.PI * u / 2);
        outputBuffer[i] = amplitude * Math.pow(cosVal, n);
      } else {
        outputBuffer[i] = 0;
      }
    }
  }

  getEquation(variables = ['x']) {
    const { amplitude, center, width, exponent } = this.params;
    const offset = fmtWithOffset(variables[0], center, fmt);
    const prefix = amplitude === 1 ? '' : `${fmt(amplitude)} × `;
    return `${prefix}HANN[(${offset}) / ${fmt(Math.abs(width))}; n = ${fmt(exponent)}]`;
  }

  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const { amplitude, center, width, exponent } = this.params;
    const offset = fmtWithOffset(variables[0], center, formatNumber);
    const scale = formatNumber(Math.abs(width));
    const prefix = amplitude === 1 ? '' : amplitude === -1 ? '-' : `${formatNumber(amplitude)} \\cdot `;
    return `${prefix}\\begin{cases}\\cos^{${formatNumber(exponent)}}\\left[\\frac{\\pi (${offset})}{2 \\cdot ${scale}}\\right] & \\left|${offset}\\right| < ${scale} \\\\ 0 & \\text{otherwise}\\end{cases}`;
  }

  getDisplayName() {
    return 'Hann Window';
  }

  static fromJSON(json) {
    return new HannWindowFunctionTerm1D(json.params);
  }
}

/**
 * Blackman Window function term
 * Formula: A₀ × (0.42 + 0.5×cos[π(x-x₀)/b] + 0.08×cos[2π(x-x₀)/b]) × RECT[(x-x₀)/(2b)]
 * Three-term cosine window with excellent sidelobe suppression (-58 dB)
 */
export class BlackmanWindowFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('blackman-window', windowParameters(params, 'blackman-window'));
  }

  static isBipolar() {
    return false;
  }

  /**
   * Get the analytical min/max range of this function.
   * Blackman window is unipolar: ranges from 0 (outside window or at edges) to amplitude.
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
        displayName: 'Half Width',
        label: 'b',
        type: 'number',
        default: 32.0,
        min: 0.001,
        max: 1000,
        step: 1.0,
        unit: ''
      }
    ];
  }

  generate(indices) {
    const { amplitude, center, width } = this.params;
    const absWidth = Math.abs(width);

    return indices.map(x => {
      const u = (x - center) / absWidth;
      if (Math.abs(u) < 1) {
        // Same cosine sum, factored to avoid cancellation near the zero edges.
        const c = Math.sin(Math.PI * (1 - Math.abs(u)) / 2);
        const c2 = c * c;
        return amplitude * c2 * (0.36 + 0.64 * c2);
      }
      return 0;
    });
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width } = this.params;
    const absWidth = Math.abs(width);

    for (let i = 0; i < indices.length; i++) {
      const x = indices[i];
      const u = (x - center) / absWidth;
      if (Math.abs(u) < 1) {
        // Same cosine sum, factored to avoid cancellation near the zero edges.
        const c = Math.sin(Math.PI * (1 - Math.abs(u)) / 2);
        const c2 = c * c;
        outputBuffer[i] = amplitude * c2 * (0.36 + 0.64 * c2);
      } else {
        outputBuffer[i] = 0;
      }
    }
  }

  getEquation(variables = ['x']) {
    const { amplitude, center, width } = this.params;
    const x = variables[0];



    let eq = '';

    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    eq += 'BLKM[';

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
   * Formula: A₀ × (0.42 + 0.5·cos[πu] + 0.08·cos[2πu])
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string} LaTeX string
   */
  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const { amplitude, center, width } = this.params;
    const offset = fmtWithOffset(variables[0], center, formatNumber);
    const scale = formatNumber(Math.abs(width));
    const u = `\\frac{${offset}}{${scale}}`;
    const prefix = amplitude === 1 ? '' : amplitude === -1 ? '-' : `${formatNumber(amplitude)} \\cdot `;
    return `${prefix}\\begin{cases}0.42 + 0.5 \\cos\\left[\\pi ${u}\\right] + 0.08 \\cos\\left[2\\pi ${u}\\right] & \\left|${offset}\\right| < ${scale} \\\\ 0 & \\text{otherwise}\\end{cases}`;
  }

  getDisplayName() {
    return 'Blackman Window';
  }

  static fromJSON(json) {
    return new BlackmanWindowFunctionTerm1D(json.params);
  }
}

/**
 * Parzen Window function term
 * Scaled cubic B-spline
 * Formula varies by region - see generate() for details
 */
export class ParzenWindowFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('parzen-window', windowParameters(params, 'parzen-window'));
  }

  static isBipolar() {
    return false;
  }

  /**
   * Get the analytical min/max range of this function.
   * Parzen window is unipolar: ranges from 0 (outside window) to amplitude.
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
        displayName: 'Half Width',
        label: 'b',
        type: 'number',
        default: 32.0,
        min: 0.001,
        max: 1000,
        step: 1.0,
        unit: ''
      }
    ];
  }

  generate(indices) {
    const { amplitude, center, width } = this.params;
    const absWidth = Math.abs(width);

    return indices.map(x => {
      const u = Math.abs((x - center) / absWidth);

      if (u > 1) {
        return 0;
      } else if (u <= 0.5) {
        // Inner region: 1 - 6u² + 6u³
        return amplitude * (1 - 6 * u * u + 6 * u * u * u);
      } else {
        // Outer region: 2(1-u)³
        const oneMinusU = 1 - u;
        return amplitude * (2 * oneMinusU) * oneMinusU * oneMinusU;
      }
    });
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width } = this.params;
    const absWidth = Math.abs(width);

    for (let i = 0; i < indices.length; i++) {
      const x = indices[i];
      const u = Math.abs((x - center) / absWidth);

      if (u > 1) {
        outputBuffer[i] = 0;
      } else if (u <= 0.5) {
        // Inner region: 1 - 6u² + 6u³
        outputBuffer[i] = amplitude * (1 - 6 * u * u + 6 * u * u * u);
      } else {
        // Outer region: 2(1-u)³
        const oneMinusU = 1 - u;
        outputBuffer[i] = amplitude * (2 * oneMinusU) * oneMinusU * oneMinusU;
      }
    }
  }

  getEquation(variables = ['x']) {
    const { amplitude, center, width } = this.params;
    const x = variables[0];



    let eq = '';

    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    eq += 'PARZ[';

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
   * Parzen is a piecewise B-spline window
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

    latex += '\\mathrm{PARZ}\\left[';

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

  getDisplayName() {
    return 'Parzen Window';
  }

  static fromJSON(json) {
    return new ParzenWindowFunctionTerm1D(json.params);
  }
}

/**
 * Welch Window function term
 * Formula: A₀ × (1 - ((x-x₀)/b)²) × RECT[(x-x₀)/(2b)]
 * Simple parabolic window
 */
export class WelchWindowFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('welch-window', windowParameters(params, 'welch-window'));
  }

  static isBipolar() {
    return false;
  }

  /**
   * Get the analytical min/max range of this function.
   * Welch window is unipolar: ranges from 0 (outside window or at edges) to amplitude.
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
        displayName: 'Half Width',
        label: 'b',
        type: 'number',
        default: 32.0,
        min: 0.001,
        max: 1000,
        step: 1.0,
        unit: ''
      }
    ];
  }

  generate(indices) {
    const { amplitude, center, width } = this.params;
    const absWidth = Math.abs(width);

    return indices.map(x => {
      const u = (x - center) / absWidth;
      if (Math.abs(u) <= 1) {
        // Welch: 1 - u²
        return amplitude * (1 - u * u);
      }
      return 0;
    });
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width } = this.params;
    const absWidth = Math.abs(width);

    for (let i = 0; i < indices.length; i++) {
      const x = indices[i];
      const u = (x - center) / absWidth;
      if (Math.abs(u) <= 1) {
        // Welch: 1 - u²
        outputBuffer[i] = amplitude * (1 - u * u);
      } else {
        outputBuffer[i] = 0;
      }
    }
  }

  getEquation(variables = ['x']) {
    const { amplitude, center, width } = this.params;
    const x = variables[0];



    let eq = '';

    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    eq += 'WELC[';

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
   * Formula: A₀ × (1 - ((x-x₀)/b)²)
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string} LaTeX string
   */
  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const { amplitude, center, width } = this.params;
    const offset = fmtWithOffset(variables[0], center, formatNumber);
    const scale = formatNumber(Math.abs(width));
    const prefix = amplitude === 1 ? '' : amplitude === -1 ? '-' : `${formatNumber(amplitude)} \\cdot `;
    return `${prefix}\\begin{cases}1 - \\left(\\frac{${offset}}{${scale}}\\right)^2 & \\left|${offset}\\right| \\leq ${scale} \\\\ 0 & \\text{otherwise}\\end{cases}`;
  }

  getDisplayName() {
    return 'Welch Window';
  }

  static fromJSON(json) {
    return new WelchWindowFunctionTerm1D(json.params);
  }
}
