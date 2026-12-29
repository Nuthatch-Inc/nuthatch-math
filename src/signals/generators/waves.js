import { phaseOffsetText, phaseOffsetLatex } from './phaseEquation.js';
import { additionResidual, binary64Units, divideBinary64Units } from '../../math/binaryParts.js';
import { generatorWidth } from './generatorWidth.js';
import { fmt, fmtBoundary, fmtBoundaryLatex, fmtCompactLatex, fmtWithOffset } from '../equationFormatting.js';
import { periodicPhaseAngle, squareWaveParameters, writeSquareWave } from './squareWaveShape.js';
import { foldedRemainder, sinusoidParameterMetadata, sinusoidParameters, sinusoidPhaseOffset, writeSinusoid } from './sinusoidParameters.js';

/**
 * Wave-related function term classes
 * Includes: Sine, Cosine, Square Wave, Sawtooth Wave, Triangle Wave, Complex Exponential
 */

import { FunctionTerm1D } from '../FunctionTerm.js';

/**
 * Sine wave function term
 * Formula: A₀ × sin[2π((x - x₀) / X₀) + φ₀]
 * Matches SignalShow's SineFunctionTerm1D
 */
export class SineFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('sine', sinusoidParameters(params));
  }

  /**
   * Returns true if this function oscillates between positive and negative values
   * @returns {boolean}
   */
  static isBipolar() {
    return true;
  }

  /**
   * Get the analytical range for this sine wave.
   * Sine oscillates between -amplitude and +amplitude.
   * @returns {{ min: number, max: number }}
   */
  getRange() {
    const absAmp = Math.abs(this.params.amplitude);
    return { min: -absAmp, max: absAmp };
  }

  /**
   * Get parameter metadata for UI
   * @returns {Array<Object>}
   */
  static getParameterMetadata() {
    return sinusoidParameterMetadata();
  }

  /**
   * Generate sine wave values at given indices
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of y-values
   */
  generate(indices) {
    const output = new indices.constructor(indices.length);
    this.generateInto(indices, output);
    return output;
  }

  /**
   * Generate into buffer without allocation
   * @param {number[]} indices
   * @param {Float64Array} outputBuffer
   */
  generateInto(indices, outputBuffer) {
    writeSinusoid(indices, this.params, null, outputBuffer);
  }

  /**
   * Get equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const { amplitude, center, width, phase } = this.params;
    const x = variables[0];

    // Build equation with smart formatting
    let eq = '';

    // Amplitude prefix
    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    // Main function
    eq += 'SIN[2π';

    // Argument
    if (center === 0 && width === 1) {
      eq += x;
    } else if (center === 0) {
      eq += `(${x} / ${fmt(width)})`;
    } else if (width === 1) {
      eq += `(${fmtWithOffset(x, center, fmt)})`;
    } else {
      eq += `((${fmtWithOffset(x, center, fmt)}) / ${fmt(width)})`;
    }

    eq += phaseOffsetText(phase);

    eq += ']';

    return eq;
  }

  /**
   * Get LaTeX equation representation
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string} LaTeX string
   */
  getLatexEquation(variables = ['x'], { formatNumber } = {}) {
    const { amplitude, center, width, phase } = this.params;
    const x = variables[0];

    // Helper to format numbers
    const fmt = formatNumber ?? fmtCompactLatex;

    let latex = '';

    // Amplitude prefix
    if (amplitude !== 1.0) {
      if (amplitude === -1.0) {
        latex += '-';
      } else {
        latex += `${fmt(amplitude)} \\cdot `;
      }
    }

    // sin function
    latex += '\\sin\\left[';

    // Build the argument: 2π((x - x₀) / X₀) + φ
    // Frequency term: 2π(x - x₀)/X₀
    let freqTerm = '2\\pi';
    if (center === 0 && width === 1) {
      freqTerm += ` ${x}`;
    } else if (center === 0) {
      freqTerm += `\\frac{${x}}{${fmt(width)}}`;
    } else {

      if (width === 1) {
        freqTerm += `(${fmtWithOffset(x, center, fmt)})`;
      } else {
        freqTerm += `\\frac{${fmtWithOffset(x, center, fmt)}}{${fmt(width)}}`;
      }
    }
    latex += freqTerm + phaseOffsetLatex(phase, formatNumber);
    latex += '\\right]';

    return latex;
  }

  /**
   * Get display name based on parameters
   * @returns {string}
   */
  getDisplayName() {
    return 'Sinusoid (Sine)';
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {SineFunctionTerm1D}
   */
  static fromJSON(json) {
    return new SineFunctionTerm1D(json.params);
  }
}

/**
 * Cosine wave function term
 * Formula: A₀ × cos[2π((x - x₀) / X₀) + φ₀]
 * Matches SignalShow's CosineFunctionTerm1D
 * Identical to sine but with even symmetry (cos[-x] = cos[x])
 */
export class CosineFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('cosine', sinusoidParameters(params));
  }

  /**
   * Returns true if this function oscillates between positive and negative values
   * @returns {boolean}
   */
  static isBipolar() {
    return true;
  }

  /**
   * Get the analytical range for this cosine wave.
   * Cosine oscillates between -amplitude and +amplitude.
   * @returns {{ min: number, max: number }}
   */
  getRange() {
    const absAmp = Math.abs(this.params.amplitude);
    return { min: -absAmp, max: absAmp };
  }

  /**
   * Get parameter metadata for UI
   * @returns {Array<Object>}
   */
  static getParameterMetadata() {
    return sinusoidParameterMetadata();
  }

  /**
   * Generate cosine wave values at given indices
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of y-values
   */
  generate(indices) {
    const output = new indices.constructor(indices.length);
    this.generateInto(indices, output);
    return output;
  }

  /**
   * Generate into buffer without allocation
   * @param {number[]} indices
   * @param {Float64Array} outputBuffer
   */
  generateInto(indices, outputBuffer) {
    writeSinusoid(indices, this.params, outputBuffer, null);
  }

  /**
   * Get equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const { amplitude, center, width, phase } = this.params;
    const x = variables[0];

    // Build equation with smart formatting
    let eq = '';

    // Amplitude prefix
    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    // Main function
    eq += 'COS[2π';

    // Argument
    if (center === 0 && width === 1) {
      eq += x;
    } else if (center === 0) {
      eq += `(${x} / ${fmt(width)})`;
    } else if (width === 1) {
      eq += `(${fmtWithOffset(x, center, fmt)})`;
    } else {
      eq += `((${fmtWithOffset(x, center, fmt)}) / ${fmt(width)})`;
    }

    eq += phaseOffsetText(phase);

    eq += ']';

    return eq;
  }

  /**
   * Get LaTeX equation representation
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string} LaTeX string
   */
  getLatexEquation(variables = ['x'], { formatNumber } = {}) {
    const { amplitude, center, width, phase } = this.params;
    const x = variables[0];

    // Helper to format numbers
    const fmt = formatNumber ?? fmtCompactLatex;

    let latex = '';

    // Amplitude prefix
    if (amplitude !== 1.0) {
      if (amplitude === -1.0) {
        latex += '-';
      } else {
        latex += `${fmt(amplitude)} \\cdot `;
      }
    }

    // cos function
    latex += '\\cos\\left[';

    // Build the argument: 2π((x - x₀) / X₀) + φ
    // Frequency term: 2π(x - x₀)/X₀
    let freqTerm = '2\\pi';
    if (center === 0 && width === 1) {
      freqTerm += ` ${x}`;
    } else if (center === 0) {
      freqTerm += `\\frac{${x}}{${fmt(width)}}`;
    } else {

      if (width === 1) {
        freqTerm += `(${fmtWithOffset(x, center, fmt)})`;
      } else {
        freqTerm += `\\frac{${fmtWithOffset(x, center, fmt)}}{${fmt(width)}}`;
      }
    }
    latex += freqTerm + phaseOffsetLatex(phase, formatNumber);
    latex += '\\right]';

    return latex;
  }

  /**
   * Get display name based on parameters
   * @returns {string}
   */
  getDisplayName() {
    return 'Sinusoid (Cosine)';
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {CosineFunctionTerm1D}
   */
  static fromJSON(json) {
    return new CosineFunctionTerm1D(json.params);
  }
}

/**
 * Square Wave function term
 * Formula: A₀ × SGN[b + cos[2π((x - x₀) / X₀) + φ₀]]
 * Thresholded sinusoid with discrete outputs ±A₀
 * Bias parameter b controls duty cycle: b=0 gives 50%, b>0 increases positive lobe
 * Matches SignalShow's SquareWaveFunctionTerm1D
 */
export class SquareWaveFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('square-wave', squareWaveParameters(params));
  }

  /**
   * Returns true if this function oscillates between positive and negative values
   * @returns {boolean}
   */
  static isBipolar() {
    return true;
  }

  /**
   * Get the analytical range for this square wave.
   * Square wave outputs ±amplitude (or 0 at crossings).
   * @returns {{ min: number, max: number }}
   */
  getRange() {
    const absAmp = Math.abs(this.params.amplitude);
    return { min: -absAmp, max: absAmp };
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
        displayName: 'Line Pair',
        label: 'X_0',
        type: 'number',
        default: 32.0,
        min: 0.1,
        max: 1000,
        step: 1.0,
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
        name: 'bias',
        setsBoundary: true,
        label: 'b',
        type: 'number',
        default: 0.0,
        min: -2,
        max: 2,
        step: 0.1,
        unit: ''
      }
    ];
  }

  /**
   * Generate square wave values at given indices
   * Implements A₀ × SGN[b + cos[2π((x - x₀) / X₀) + φ₀]]
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of y-values (±amplitude or 0)
   */
  generate(indices) {
    const output = new indices.constructor(indices.length);
    this.generateInto(indices, output);
    return output;
  }

  generateInto(indices, outputBuffer) {
    writeSquareWave(indices, this.params, outputBuffer);
  }

  /**
   * Get equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const { amplitude, center, width, phase, bias } = this.params;
    const x = variables[0];

    // Build equation with smart formatting
    let eq = '';

    // Amplitude prefix
    if (amplitude !== 1.0) {
      eq += `${fmtBoundary(amplitude)} × `;
    }

    // Main function - SGN[b + COS[...]]
    eq += 'SGN[';

    // Bias term
    if (bias !== 0) {
      eq += `${fmtBoundary(bias)} + `;
    }

    eq += 'COS[2π';

    // Argument
    if (center === 0 && width === 1) {
      eq += x;
    } else if (center === 0) {
      eq += `(${x} / ${fmtBoundary(width)})`;
    } else if (width === 1) {
      eq += `(${fmtWithOffset(x, center, fmtBoundary)})`;
    } else {
      eq += `((${fmtWithOffset(x, center, fmtBoundary)}) / ${fmtBoundary(width)})`;
    }

    eq += phaseOffsetText(phase);

    eq += ']]';  // Close COS and SGN

    return eq;
  }

  /**
   * Get LaTeX equation representation
   * Formula: A₀ × SGN[b + cos[2π((x - x₀) / X₀) + φ₀]]
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string} LaTeX string
   */
  getLatexEquation(variables = ['x'], { formatNumber } = {}) {
    const { amplitude, center, width, phase, bias } = this.params;
    const x = variables[0];

    const fmt = formatNumber ?? fmtBoundaryLatex;

    let latex = '';

    if (amplitude !== 1.0) {
      if (amplitude === -1.0) {
        latex += '-';
      } else {
        latex += `${fmt(amplitude)} \\cdot `;
      }
    }

    latex += '\\mathrm{sgn}\\left[';

    if (bias !== 0) {
      latex += `${fmt(bias)} + `;
    }

    latex += '\\cos\\left(2\\pi';

    if (center === 0) {
      if (width === 1) {
        latex += ` ${x}`;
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

    latex += phaseOffsetLatex(phase, formatNumber);

    latex += '\\right)\\right]';

    return latex;
  }

  /**
   * Get display name
   * @returns {string}
   */
  getDisplayName() {
    return 'Square Wave';
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {SquareWaveFunctionTerm1D}
   */
  static fromJSON(json) {
    return new SquareWaveFunctionTerm1D(json.params);
  }
}

function sawtoothPhase(phase) {
  const { degrees, residual } = periodicPhaseAngle(phase % (2 * Math.PI));
  // Equivalent settings such as 60° and −300° give the same ramp.
  const reduced = degrees - 360 * Math.round(degrees / 360);
  return { degrees: reduced, residual, turns: reduced / 360 + residual / (2 * Math.PI) };
}

// A reset lies at center + period × (halfTurn − phase in turns).
// Keep whole degrees as fractions of 360. For example, 60° is exactly
// one sixth of a turn, while the adjacent stored radians lie to either side.
function sawtoothResetBoundary(halfTurn, period, center, { degrees, residual }) {
  const unit = residual ? binary64Units(2 * Math.PI) : 1n;
  const denominator = 360n * unit;
  const distance = BigInt(360 * halfTurn - degrees) * unit - 360n * binary64Units(residual);
  const numerator = binary64Units(center) * denominator + distance * binary64Units(period);
  const coordinate = divideBinary64Units(numerator, denominator);
  return { coordinate, numerator, denominator };
}

// Choose one reset in the centered period for the polar shader. In the
// direction of increasing phase the reset itself belongs to the new ramp.
export function sawtoothReset({ width, phase, center }) {
  const period = Math.abs(width);
  const origin = Math.sign(width) * foldedRemainder(center, period);
  const angle = sawtoothPhase(phase);
  const half = Math.round(angle.turns - origin / period - 0.5) + 0.5;
  return sawtoothResetBoundary(half, period, origin, angle);
}

/**
 * Sawtooth Wave function term (periodic)
 * Formula: A₀ × SAW[(x - x₀)/X₀ + φ₀/(2π)]
 * where SAW[u] = 2(u - floor(u + 0.5))
 * Contains all harmonics (odd and even) with 1/n amplitude decay
 */
export class SawtoothWaveFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('sawtooth-wave', sinusoidParameters(params));
  }

  static isBipolar() {
    return true;
  }

  /**
   * Get the analytical range for this sawtooth wave.
   * Sawtooth oscillates between -amplitude and +amplitude.
   * @returns {{ min: number, max: number }}
   */
  getRange() {
    const absAmp = Math.abs(this.params.amplitude);
    return { min: -absAmp, max: absAmp };
  }

  static getParameterMetadata() {
    return sinusoidParameterMetadata().map(param =>
      param.name === 'width' || param.name === 'center' ? { ...param, setsBoundary: true } : param);
  }

  generate(indices) {
    const output = new indices.constructor(indices.length);
    this.generateInto(indices, output);
    return output;
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width, phase } = this.params;
    const period = Math.abs(width);
    const direction = Math.sign(width);
    const centerPosition = direction * foldedRemainder(center, period);
    const angle = sawtoothPhase(phase);
    // With no offset, folding already gives the ramp itself. Only its positive
    // endpoint belongs to the next period. Use coordinate units to test the tie.
    if (centerPosition === 0 && !angle.degrees && !angle.residual && period >= 2 ** -1021) {
      const halfPeriod = period / 2;
      for (let i = 0; i < indices.length; i++) {
        const position = direction * foldedRemainder(indices[i], period);
        outputBuffer[i] = position === halfPeriod ? -amplitude : amplitude * (2 * (position / period));
      }
      return;
    }
    const phaseTurns = angle.turns;
    let resetThresholds;

    for (let i = 0; i < indices.length; i++) {
      const position = direction * foldedRemainder(indices[i], period);
      const distance = position - centerPosition;
      const spatialTurns = distance / period;
      const turns = spatialTurns + phaseTurns;
      // A small translation can round away at a half-turn. Its sign decides
      // whether this sample is still at the top of the ramp or has reset.
      const correction = additionResidual(position, -centerPosition, distance) / period
        + additionResidual(spatialTurns, phaseTurns, turns);
      let wrapped = turns - Math.round(turns);
      if (Math.abs(wrapped) >= 0.5 - 4 * Number.EPSILON) {
        const reset = Math.floor(turns) + 0.5;
        resetThresholds ??= new Map();
        if (!resetThresholds.has(reset)) {
          const { coordinate, numerator, denominator } = sawtoothResetBoundary(reset, period, centerPosition, angle);
          const difference = binary64Units(coordinate) * denominator - numerator;
          resetThresholds.set(reset, { coordinate, difference });
        }
        const boundary = resetThresholds.get(reset);
        if (position === boundary.coordinate && boundary.difference === 0n) {
          outputBuffer[i] = -amplitude;
          continue;
        }
        const beforeReset = position < boundary.coordinate || (position === boundary.coordinate && boundary.difference < 0n);
        if (beforeReset && wrapped < 0) wrapped += 1;
        else if (!beforeReset && wrapped > 0) wrapped -= 1;
      }
      outputBuffer[i] = amplitude * (2 * (wrapped + correction));
    }
  }

  getEquation(variables = ['x']) {
    const { amplitude, center, width, phase } = this.params;
    const x = variables[0];



    let eq = '';

    if (amplitude !== 1.0) {
      eq += `${fmtBoundary(amplitude)} × `;
    }

    eq += 'SAW[';

    if (center === 0 && width === 1) {
      eq += x;
    } else if (center === 0) {
      eq += `${x} / ${fmtBoundary(width)}`;
    } else if (width === 1) {
      eq += fmtWithOffset(x, center, fmtBoundary);
    } else {
      eq += `(${fmtWithOffset(x, center, fmtBoundary)}) / ${fmtBoundary(width)}`;
    }

    eq += phaseOffsetText(phase, { turns: true });

    eq += ']';

    return eq;
  }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names
   * @returns {string}
   */
  getLatexEquation(variables = ['x'], { formatNumber } = {}) {
    const { amplitude, center, width, phase } = this.params;
    const x = variables[0];

    const fmt = formatNumber ?? fmtBoundaryLatex;

    let latex = '';

    // Amplitude prefix
    if (amplitude !== 1.0) {
      if (amplitude === -1.0) {
        latex += '-';
      } else {
        latex += `${fmt(amplitude)} \\cdot `;
      }
    }

    latex += '\\mathrm{SAW}\\left[';

    // Build argument: (x - x₀)/X₀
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

    latex += phaseOffsetLatex(phase, formatNumber, { turns: true });

    latex += '\\right]';

    return latex;
  }

  getDisplayName() {
    return 'Sawtooth Wave';
  }

  static fromJSON(json) {
    return new SawtoothWaveFunctionTerm1D(json.params);
  }
}

/**
 * Triangle Wave function term (periodic, infinite support)
 * Formula: A₀ × TRI[(x - x₀)/X₀ + φ₀/(2π)]
 * where periodic TRI[u] = 1 - 4|u - floor(u + 0.5)|
 * Contains only odd harmonics with 1/n² amplitude decay
 */
export class TriangleWaveFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('triangle-wave', sinusoidParameters(params));
  }

  static isBipolar() {
    return true;
  }

  /**
   * Get the analytical range for this triangle wave.
   * Triangle wave oscillates between -amplitude and +amplitude.
   * @returns {{ min: number, max: number }}
   */
  getRange() {
    const absAmp = Math.abs(this.params.amplitude);
    return { min: -absAmp, max: absAmp };
  }

  static getParameterMetadata() {
    return sinusoidParameterMetadata();
  }

  generate(indices) {
    const output = new indices.constructor(indices.length);
    this.generateInto(indices, output);
    return output;
  }

  generateInto(indices, outputBuffer) {
    const { amplitude, center, width, phase } = this.params;
    // Reduce the coordinates separately so subtraction and division retain
    // the fractional cycle even at a distant center or a subnormal period.
    const period = Math.abs(width);
    const origin = foldedRemainder(center, period);
    const { quadrant, residual } = sinusoidPhaseOffset(phase);
    const phaseTurns = quadrant / 4 + residual / (2 * Math.PI);
    for (let i = 0; i < indices.length; i++) {
      const turns = (foldedRemainder(indices[i], period) - origin) / width + phaseTurns;
      outputBuffer[i] = amplitude * (1 - 4 * Math.abs(turns - Math.round(turns)));
    }
  }

  getEquation(variables = ['x']) {
    const { amplitude, center, width, phase } = this.params;
    const x = variables[0];



    let eq = '';

    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    eq += 'TRI[';

    if (center === 0 && width === 1) {
      eq += x;
    } else if (center === 0) {
      eq += `${x} / ${fmt(width)}`;
    } else if (width === 1) {
      eq += fmtWithOffset(x, center, fmt);
    } else {
      eq += `(${fmtWithOffset(x, center, fmt)}) / ${fmt(width)}`;
    }

    eq += phaseOffsetText(phase, { turns: true });

    eq += ']';

    return eq;
  }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names
   * @returns {string}
   */
  getLatexEquation(variables = ['x'], { formatNumber } = {}) {
    const { amplitude, center, width, phase } = this.params;
    const x = variables[0];

    const fmt = formatNumber ?? fmtCompactLatex;

    let latex = '';

    // Amplitude prefix
    if (amplitude !== 1.0) {
      if (amplitude === -1.0) {
        latex += '-';
      } else {
        latex += `${fmt(amplitude)} \\cdot `;
      }
    }

    latex += '\\mathrm{TRI}\\left[';

    // Build argument: (x - x₀)/X₀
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

    latex += phaseOffsetLatex(phase, formatNumber, { turns: true });

    latex += '\\right]';

    return latex;
  }

  getDisplayName() {
    return 'Triangle Wave';
  }

  static fromJSON(json) {
    return new TriangleWaveFunctionTerm1D(json.params);
  }
}

/**
 * Complex Exponential function term
 * Formula: A₀ × exp(i[2π(x - x₀)/X₀ + φ₀]) = A₀ × (cos[Φ] + i×sin[Φ])
 * This is a complex-valued function that generates paired real/imaginary data.
 * Section 6.3 of the textbook: eq. 6.146
 */
export class ComplexExponentialFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('complex-exponential', sinusoidParameters(params));
  }

  /**
   * Returns true if this function oscillates between positive and negative values
   * @returns {boolean}
   */
  static isBipolar() {
    return true;
  }

  /**
   * Returns true if this function is complex-valued
   * @returns {boolean}
   */
  static isComplex() {
    return true;
  }

  /**
   * Get the analytical range for complex exponential.
   * Both real (cos) and imaginary (sin) parts oscillate between -amplitude and +amplitude.
   * @returns {{ min: number, max: number }}
   */
  getRange() {
    const absAmp = Math.abs(this.params.amplitude);
    return { min: -absAmp, max: absAmp };
  }

  /**
   * Get parameter metadata for UI
   * @returns {Array<Object>}
   */
  static getParameterMetadata() {
    return sinusoidParameterMetadata();
  }

  /**
   * Generate the REAL part of the complex exponential (cosine)
   * Scalar contributions use this projection; complex contributions use both channels.
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of y-values
   */
  generate(indices) {
    const output = new indices.constructor(indices.length);
    this.generateInto(indices, output);
    return output;
  }

  /**
   * Generate Real part into buffer
   */
  generateInto(indices, outputBuffer) {
    writeSinusoid(indices, this.params, outputBuffer, null);
  }

  /**
   * Generate both real and imaginary parts of the complex exponential
   * @param {number[]} indices - Array of x-values
   * @returns {{real: number[], imag: number[]}} - Object with real and imaginary arrays
   */
  generateComplex(indices) {
    const real = new Array(indices.length), imag = new Array(indices.length);
    this.generateComplexInto(indices, real, imag);
    return { real, imag };
  }

  /**
   * Generate complex data into provided buffers
   * @param {number[]} indices
   * @param {Float64Array} realBuffer
   * @param {Float64Array} imagBuffer
   */
  generateComplexInto(indices, realBuffer, imagBuffer) {
    writeSinusoid(indices, this.params, realBuffer, imagBuffer);
  }

  /**
   * Generate the IMAGINARY part of the complex exponential (sine)
   * Explicit component accessor. Scalar contribution routing uses generate(),
   * including when the cosine component is placed in the imaginary channel.
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of y-values
   */
  generateImaginary(indices) {
    const output = new indices.constructor(indices.length);
    writeSinusoid(indices, this.params, null, output);
    return output;
  }

  /**
   * Get equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getEquation(variables = ['x']) {
    const { amplitude, center, width, phase } = this.params;
    const x = variables[0];



    let eq = '';

    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    eq += 'exp(\\imagunit[2π';

    if (center === 0 && width === 1) {
      eq += x;
    } else if (center === 0) {
      eq += `(${x} / ${fmt(width)})`;
    } else if (width === 1) {
      eq += `(${fmtWithOffset(x, center, fmt)})`;
    } else {
      eq += `((${fmtWithOffset(x, center, fmt)}) / ${fmt(width)})`;
    }

    eq += phaseOffsetText(phase);

    eq += '])';

    return eq;
  }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names (e.g., ['x'])
   * @returns {string}
   */
  getLatexEquation(variables = ['x'], { formatNumber } = {}) {
    const { amplitude, center, width, phase } = this.params;
    const x = variables[0];

    const fmt = formatNumber ?? fmtCompactLatex;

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

    // Build the argument: 2π(x - x₀)/X₀ + φ₀
    let freqTerm = '2\\pi';
    if (center === 0 && width === 1) {
      freqTerm += ` ${x}`;
    } else if (center === 0) {
      freqTerm += `\\frac{${x}}{${fmt(width)}}`;
    } else {

      if (width === 1) {
        freqTerm += `(${fmtWithOffset(x, center, fmt)})`;
      } else {
        freqTerm += `\\frac{${fmtWithOffset(x, center, fmt)}}{${fmt(width)}}`;
      }
    }
    latex += freqTerm;

    latex += phaseOffsetLatex(phase, formatNumber);

    latex += '\\right]\\right)';

    return latex;
  }

  /**
   * Get display name based on parameters
   * @returns {string}
   */
  getDisplayName() {
    return 'Complex Exponential (Sinusoid)';
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {ComplexExponentialFunctionTerm1D}
   */
  static fromJSON(json) {
    return new ComplexExponentialFunctionTerm1D(json.params);
  }
}
