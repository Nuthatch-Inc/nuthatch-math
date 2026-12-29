import { constantParameters } from '../generators/constantParameters.js';
import { delta2DParameters } from './delta2DParameters.js';
import { fmt, fmtLatex } from '../equationFormatting.js';
/**
 * 2D Impulse Functions (Zero, Delta, Constant, Point Array)
 */

import { FunctionTerm2D, centerParameters2D } from './base.js';


/**
 * Zero2D - 2D zero function
 *
 * Produces zero everywhere. This is the simplest 2D function and useful as a
 * default/placeholder when no signal is defined.
 * Parameters: none
 */
export class Zero2D extends FunctionTerm2D {

  constructor(params = {}) {
    super('zero2d', {});
  }

  static getParameterMetadata() {
    return [];
  }

  /**
   * Get default parameters for this function type.
   */
  static getDefaultParams(dimX, dimY) {
    return {};
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const size = xIndices.length;
    return new Float64Array(size); // Already initialized to zeros
  }

  getEquation(variables = ['x', 'y']) {
    return '0';
  }

  getLatexEquation(variables = ['x', 'y']) {
    return '0';
  }

  /**
   * Get the analytical min/max range of this function.
   * Zero function always returns (0, 0).
   * @returns {{min: number, max: number}}
   */
  getRange() {
    return { min: 0, max: 0 };
  }

  getDisplayName() {
    return 'Zero';
  }

  /**
   * Get metadata for interactive draggable handles.
   * Zero2D has no parameters, so no handles.
   */
  static getHandleMetadata() {
    return {
      verticalLines: [],
      horizontalLines: [],
      rotatedLines: [],
      rotationHandles: [],
    };
  }

  static isBipolar() {
    return false;
  }
}

/**
 * Delta2D - 2D impulse (delta function)
 *
 * Produces amplitude at (centerX, centerY), 0 elsewhere.
 * Parameters: amplitude, centerX, centerY
 */
export class Delta2D extends FunctionTerm2D {
  /** Shader function identifier used by WebGLSignalAccumulator */
  static shaderType = 'delta2d';

  constructor(params = {}) {
    super('delta2d', delta2DParameters(params));
  }

  /**
   * Transform JS params to shader-ready params.
   */
  static getShaderParams(params) {
    return delta2DParameters(params);
  }

  /**
   * Get default parameters for this function type.
   */
  static getDefaultParams(dimX, dimY) {
    return {
      amplitude: 1.0,
      centerX: 0,
      centerY: 0
    };
  }

  static getParameterMetadata() {
    return [
      { name: 'amplitude', type: 'number', default: 1.0, min: -1000, max: 1000, step: 0.1 },
      ...centerParameters2D('integer')
    ];
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const { amplitude, centerX, centerY } = this.params;
    // DANGEROUS ALTERNATIVE CODEPATH: existing FunctionTerm2D array/model API,
    // independently checked against the GPU on integer sample grids. Live and
    // saved signals use FS_DELTA_2D; do not select this as a CPU drag/release
    // fallback. Remove alongside that array API if it is retired.
    const size = xIndices.length;
    const result = new Float64Array(size);

    // Find the index where x === centerX and y === centerY
    for (let i = 0; i < size; i++) {
      if (Math.round(xIndices[i]) === centerX && Math.round(yIndices[i]) === centerY) {
        result[i] = amplitude;
        break; // Only one impulse
      }
    }

    return result;
  }

  getEquation(variables = ['x', 'y']) {
    const { amplitude, centerX, centerY } = this.params;
    const ampStr = amplitude === 1 ? '' : `${fmt(amplitude)} × `;
    return `${ampStr}δ[${variables[0]}, ${centerX}] × δ[${variables[1]}, ${centerY}]`;
  }

  getLatexEquation(variables = ['x', 'y'], { formatNumber = fmtLatex } = {}) {
    const fmt = formatNumber;
    const { amplitude, centerX, centerY } = this.params;
    const ampStr = amplitude === 1 ? '' : `${fmt(amplitude)} \\cdot `;
    return `${ampStr}\\delta_{${variables[0]},${centerX}}\\delta_{${variables[1]},${centerY}}`;
  }

  /**
   * Get the analytical min/max range of this function.
   * Delta is unipolar: ranges from 0 to amplitude.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0
      ? { min: 0, max: amplitude }
      : { min: amplitude, max: 0 };
  }

  getDisplayName() {
    return 'Delta';
  }

  /**
   * Get metadata for interactive draggable handles.
   */
  static getHandleMetadata() {
    return {
      verticalLines: [
        {
          id: 'centerX',
          paramName: 'centerX',
          label: 'Center X',
          position: (params) => params.centerX ?? 0,
          computeParam: (x) => Math.round(x),
        },
      ],
      horizontalLines: [
        {
          id: 'centerY',
          paramName: 'centerY',
          label: 'Center Y',
          position: (params) => params.centerY ?? 0,
          computeParam: (y) => Math.round(y),
        },
      ],
      rotatedLines: [],
      rotationHandles: [],
    };
  }

  static isBipolar() {
    return true;
  }
}

/**
 * Constant2D - Uniform constant value
 *
 * Produces the same value everywhere.
 * Parameters: amplitude
 */
export class Constant2D extends FunctionTerm2D {
  /** Shader function identifier used by WebGLSignalAccumulator */
  static shaderType = 'constant2d';

  constructor(params = {}) {
    super('constant2d', constantParameters(params));
  }

  /**
   * Transform JS params to shader-ready params.
   */
  static getShaderParams(params, dimensions) {
    return {
      amplitude: constantParameters(params).amplitude,
      centerX: 0,
      centerY: 0
    };
  }

  /**
   * Get default parameters for this function type.
   */
  static getDefaultParams(dimX, dimY) {
    return {
      amplitude: 1.0
    };
  }

  static getParameterMetadata() {
    return [
      { name: 'amplitude', type: 'number', default: 1.0, min: -1000, max: 1000, step: 0.1 }
    ];
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const { amplitude } = this.params;
    const size = xIndices.length;
    const result = new Float64Array(size);
    result.fill(amplitude);
    return result;
  }

  getEquation(variables = ['x', 'y']) {
    return `${fmt(this.params.amplitude)}`;
  }

  getLatexEquation(variables = ['x', 'y'], { formatNumber = fmtLatex } = {}) {
    const fmt = formatNumber;
    return `${fmt(this.params.amplitude)}`;
  }

  /**
   * Get the analytical min/max range of this function.
   * Constant function: range is just (amplitude, amplitude).
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude } = this.params;
    return { min: amplitude, max: amplitude };
  }

  getDisplayName() {
    return 'Constant';
  }

  static getHandleMetadata() {
    return {
      verticalLines: [],
      horizontalLines: [],
      rotatedLines: [],
      rotationHandles: [],
    };
  }

  static isBipolar() {
    return true;
  }
}

/**
 * ComplexConstant2D - Uniform complex constant value
 *
 * Produces the same complex value (amplitudeReal + i*amplitudeImag) everywhere.
 * Parameters: amplitudeReal, amplitudeImag
 */
export class ComplexConstant2D extends FunctionTerm2D {
  getComponentRanges() {
    const { amplitudeReal, amplitudeImag } = this.params;
    return { real: { min: amplitudeReal, max: amplitudeReal }, imag: { min: amplitudeImag, max: amplitudeImag } };
  }

  /** Shader function identifier used by WebGLSignalAccumulator */
  static shaderType = 'complexConstant2d';

  constructor(params = {}) {
    super('complex-constant2d', constantParameters(params, true));
  }

  static isComplex() {
    return true;
  }

  static isBipolar() {
    return false;
  }

  /**
   * Transform JS params to shader-ready params.
   */
  static getShaderParams(params, dimensions) {
    return constantParameters(params, true);
  }

  /**
   * Get default parameters for this function type.
   */
  static getDefaultParams(dimX, dimY) {
    return {
      amplitudeReal: 1.0,
      amplitudeImag: 0.0
    };
  }

  static getParameterMetadata() {
    return [
      { name: 'amplitudeReal', label: 'A₀', type: 'number', default: 1.0, min: -100000, max: 100000, step: 0.1 },
      { name: 'amplitudeImag', label: 'A₁', type: 'number', default: 0.0, min: -100000, max: 100000, step: 0.1 }
    ];
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const { amplitudeReal } = this.params;
    const size = xIndices.length;
    const result = new Float64Array(size);
    result.fill(amplitudeReal);
    return result;
  }

  generateComplex(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const { amplitudeReal, amplitudeImag } = this.params;
    const size = xIndices.length;
    const real = new Float64Array(size);
    const imag = new Float64Array(size);
    real.fill(amplitudeReal);
    imag.fill(amplitudeImag);
    return { real, imag };
  }

  getEquation(variables = ['x', 'y']) {
    const { amplitudeReal, amplitudeImag } = this.params;
    if (amplitudeImag === 0) return `${fmt(amplitudeReal)}`;
    if (amplitudeReal === 0) return `\\imagunit·${fmt(amplitudeImag)}`;
    const sign = amplitudeImag >= 0 ? '+' : '-';
    return `${fmt(amplitudeReal)} ${sign} \\imagunit·${fmt(Math.abs(amplitudeImag))}`;
  }

  getLatexEquation(variables = ['x', 'y'], { formatNumber = fmtLatex } = {}) {
    const fmt = formatNumber;
    const { amplitudeReal, amplitudeImag } = this.params;
    if (amplitudeImag === 0) return `${fmt(amplitudeReal)}`;
    if (amplitudeReal === 0) {
      if (amplitudeImag === 1) return '\\imagunit';
      if (amplitudeImag === -1) return '-\\imagunit';
      return `${fmt(amplitudeImag)}\\imagunit`;
    }
    const sign = amplitudeImag >= 0 ? '+' : '-';
    const imagPart = Math.abs(amplitudeImag) === 1 ? '\\imagunit' : `${fmt(Math.abs(amplitudeImag))}\\imagunit`;
    return `${fmt(amplitudeReal)} ${sign} ${imagPart}`;
  }

  getRange() {
    const { amplitudeReal, amplitudeImag } = this.params;
    return {
      min: Math.min(amplitudeReal, amplitudeImag),
      max: Math.max(amplitudeReal, amplitudeImag)
    };
  }

  getDisplayName() {
    return 'Complex Constant';
  }

  static getHandleMetadata() {
    return {
      verticalLines: [],
      horizontalLines: [],
      rotatedLines: [],
      rotationHandles: [],
    };
  }
}
