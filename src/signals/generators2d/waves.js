import { fourierBasisParameters, planeWaveSamples } from './fourierBasisParameters.js';
import { fmt, fmtLatex, fmtWithOffset } from '../equationFormatting.js';
/**
 * 2D Wave Function Terms
 *
 * These create complex 2D wave functions that output both real and imaginary parts.
 *
 * Supported functions:
 * - FourierBasis2D: Complex exponential f(x,y) = A₀ exp[+2πiρu + iφ₀]
 *   where u = (x-x₀)cos(θ) + (y-y₀)sin(θ)
 */

import { FunctionTerm2D, centerParameters2D } from './base.js';

/**
 * FourierBasis2D - 2D Complex Sinusoid (Fourier Basis Function)
 *
 * Computes f[x,y] = A₀ exp[+2πi(u/λ) + iφ₀]
 *
 * This is a single complex sinusoid tilted at angle θ with wavelength λ.
 * It forms the basis functions for 2D Fourier analysis.
 *
 * Parameters:
 * - amplitude (A₀): Peak amplitude of the wave
 * - width (λ): Wavelength in pixels (pixels per cycle), maps to 1D "period"
 * - rotation (θ): Wave direction angle in radians (0 = variation along X, vertical stripes)
 * - phase (φ₀): Initial phase offset in radians
 * - centerX (x₀): X coordinate of phase origin
 * - centerY (y₀): Y coordinate of phase origin
 * Saved definitions using center as the phase origin are read as centerX.
 *
 * Output:
 * - Real part: A₀ cos(2πu/λ + φ₀)
 * - Imaginary part: A₀ sin(2πu/λ + φ₀)
 * where u = (x-x₀)cosθ + (y-y₀)sinθ
 */
export class FourierBasis2D extends FunctionTerm2D {
  /** Shader identifier for WebGLSignalAccumulator */
  static shaderType = 'fourierbasis2d';
  static getPickerParams = this.getDefaultParams;

  /**
   * @param {Object} params
   * @param {number} params.amplitude - Peak amplitude (A₀)
   * @param {number} params.width - Wavelength in pixels (λ), aka period
   * @param {number} params.rotation - Wave direction angle in radians (θ)
   * @param {number} params.phase - Initial phase offset in radians (φ₀)
   * @param {number} params.centerX - X coordinate of phase origin (x₀)
   * @param {number} params.centerY - Y coordinate of phase origin (y₀)
   * @param {number} params.center - Alias for centerX (for 1D phase handle compatibility)
   */
  constructor(params = {}) {
    super('fourier-basis', fourierBasisParameters(params));
  }

  /**
   * Get default parameter values for given dimensions.
   * About 10 cycles across the smaller dimension, within the UI range.
   */
  static getDefaultParams(dimX, dimY) {
    const minDim = Math.min(dimX, dimY);
    return {
      amplitude: 1.0,
      width: Math.min(1000, Math.max(2, minDim / 10)), // Within the editor wavelength domain
      rotation: 0,
      phase: 0,
      centerX: 0,
      centerY: 0
    };
  }

  /**
   * Transform JS parameters to shader parameters.
   * Phase coefficients are prepared at the uniform boundary, before Float32.
   */
  static getShaderParams(params = {}) {
    return fourierBasisParameters(params);
  }

  static getParameterMetadata() {
    return [
      {
        name: 'amplitude',
        displayName: 'Amplitude',
        label: 'A_0',
        type: 'number',
        default: 1.0,
        min: -1000,
        max: 1000,
        step: 0.1
      },
      {
        name: 'width',
        displayName: 'Wavelength',
        label: '\\lambda',
        type: 'number',
        default: 20.0,
        min: 2,
        max: 1000,
        step: 1,
        unit: 'pixels'
      },
      {
        name: 'rotation',
        displayName: 'Rotation',
        label: '\\theta',
        type: 'number',
        default: 0.0,
        min: -Math.PI,
        max: Math.PI,
        step: 0.01,
        unit: 'rad'
      },
      {
        name: 'phase',
        displayName: 'Phase',
        label: '\\phi_0',
        type: 'number',
        default: 0.0,
        min: -Math.PI,
        max: Math.PI,
        step: 0.01,
        unit: 'rad'
      },
      ...centerParameters2D()
    ];
  }

  /**
   * Generate the real component for the array-model API.
   * For complex functions, use generateComplex() instead.
   * This scalar API returns only the REAL part.
   */
  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const { real } = this.generateComplex(xIndices, yIndices, dimX, dimY, zeroCentered);
    return real;
  }

  /**
   * Generate complex output with both real and imaginary parts.
   *
   * f[x,y] = A₀ exp[+2πi(u/λ) + iφ₀]
   * where u = (x-x₀)cosθ + (y-y₀)sinθ, λ = width (wavelength)
   *
   * Real = A₀ cos(2πu/λ + φ₀)
   * Imag = A₀ sin(2πu/λ + φ₀)
   */
  generateComplex(xIndices, yIndices, dimX, dimY, zeroCentered) {
    // DANGEROUS ALTERNATIVE CODEPATH: retained Float64 array-model API.
    // Independently checked against the GPU; live/saved fields use the shader,
    // never this as a drag/release fallback. Remove if the array API is retired.
    return planeWaveSamples(xIndices, yIndices, this.params);
  }

  /**
   * Get the analytical range for this function.
   * Both real and imaginary parts oscillate between -|A| and +|A|.
   * For complex display, magnitude ranges from 0 to |A|.
   */
  getRange() {
    const { amplitude } = this.params;
    const absAmp = Math.abs(amplitude);
    return { min: -absAmp, max: absAmp };
  }

  getEquation(variables = ['x', 'y']) {
    const {amplitude,width,rotation,phase,centerX,centerY}=this.params;
    const x=fmtWithOffset(variables[0],centerX),y=fmtWithOffset(variables[1],centerY);
    const u=rotation===0?`(${x})`:`((${x}) cos(${fmt(rotation)}) + (${y}) sin(${fmt(rotation)}))`;
    const amp=amplitude===1?'':`${fmt(amplitude)} × `;
    return `${amp}exp({{imaginaryUnit}} × (2π × ${u}/${fmt(width)} + (${fmt(phase)})))`;
  }

  getLatexEquation(variables = ['x', 'y'], { formatNumber = fmtLatex } = {}) {
    const {amplitude,width,rotation,phase,centerX,centerY}=this.params;
    const x=fmtWithOffset(variables[0],centerX,formatNumber),y=fmtWithOffset(variables[1],centerY,formatNumber);
    const u=rotation===0?x:`(${x})\\cos(${formatNumber(rotation)}) + (${y})\\sin(${formatNumber(rotation)})`;
    const amp=amplitude===1?'':`${formatNumber(amplitude)} \\cdot `;
    return `${amp}\\exp\\left[\\imagunit\\left(\\frac{2\\pi\\left(${u}\\right)}{${formatNumber(width)}} + (${formatNumber(phase)})\\right)\\right]`;
  }

  getDisplayName() {
    return 'Fourier Basis';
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
        },
      ],
      horizontalLines: [
        {
          id: 'centerY',
          paramName: 'centerY',
          label: 'Center Y',
          position: (params) => params.centerY ?? 0,
        },
      ],
      rotatedLines: [
        {
          id: 'width',
          paramName: 'width',
          label: 'Wavelength',
          symmetric: true, measureOnSignal: true, showSpan: true, spanLabel: 'One carrier cycle',
          centerParams: ['centerX', 'centerY'],
          angleParam: 'rotation',
          orientation: 'width',
          position: (params) => params.width ?? 20,
          computeParam: (dist) => Math.max(2, Math.abs(dist)),
        },
      ],
      rotationHandles: [
        {
          id: 'rotation',
          paramName: 'rotation',
          label: 'Rotation',
          centerParams: ['centerX', 'centerY'],
          radiusParam: 'width', // Use wavelength as the handle radius
          position: (params) => params.rotation ?? 0,
        },
      ],
    };
  }

  /**
   * Fourier basis is inherently bipolar (oscillates between -A and +A).
   */
  static isBipolar() {
    return true;
  }

  /**
   * This function produces complex output.
   */
  static isComplex() {
    return true;
  }

  clone() {
    return new FourierBasis2D({ ...this.params });
  }
}
