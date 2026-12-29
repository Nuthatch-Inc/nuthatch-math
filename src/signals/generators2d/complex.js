import { chirp2DParameters } from './chirp2DParameters.js';
import { chirp2DEquation } from './chirp2DEquation.js';
import { gabor2DParameters } from './gabor2DParameters.js';
import { gabor2DEquation } from './gabor2DEquation.js';
import { planeWaveSamples } from './fourierBasisParameters.js';
import { rotationDirection } from '../../grid.js';
/**
 * 2D Complex Function Terms (Gabor, Chirp)
 *
 * Complex-valued 2D functions that output both real and imaginary parts.
 *
 * Supported functions:
 * - Gabor2D: Gaussian envelope × complex exponential (2D Gabor atom)
 * - ChirpSine2D: Sine chirp: sin(πα(x'² + y'²))
 * - ChirpCosine2D: Cosine chirp: cos(πα(x'² + y'²))
 * - Chirp2D: Complex chirp: exp(+iπα(x'² + y'²))
 *
 * All support axis rotation via the rotation parameter.
 */

import { FunctionTerm2D, centerParameters2D } from './base.js';


// ─── Gabor 2D ──────────────────────────────────────────────────────────────────

/**
 * Gabor2D - 2D Gabor Atom
 *
 * g(x,y) = A₀ · exp(-π[(x'/σx)² + (y'/σy)²]) · exp(+2πi·ρ·x' + iφ₀)
 *
 * where x' = (x-x₀)cosθ + (y-y₀)sinθ
 *       y' = -(x-x₀)sinθ + (y-y₀)cosθ
 *
 * This is a Gaussian envelope modulated by a complex sinusoid.
 * It forms a joint time-frequency atom used in signal analysis.
 *
 * Parameters:
 * - amplitude (A₀): Peak amplitude
 * - centerX (x₀), centerY (y₀): Center position
 * - sigmaX (σx): Gaussian width along x' (pixels)
 * - sigmaY (σy): Gaussian width along y' (pixels)
 * - wavelength (λ): Carrier wavelength in pixels (converted to ρ = 1/λ)
 * - rotation (θ): Orientation of the carrier and Gaussian axes
 * - phase (φ₀): Carrier phase offset
 */
export class Gabor2D extends FunctionTerm2D {
  static shaderType = 'gabor2d';

  constructor(params = {}) {
    super('gabor2d', gabor2DParameters(params));
  }

  static getDefaultParams(dimX = 128, dimY = dimX) {
    const minDim = Math.min(dimX, dimY);
    return {...gabor2DParameters(),
      sigmaX: Math.max(.5, Math.min(1000, minDim / 8)),
      sigmaY: Math.max(.5, Math.min(1000, minDim / 8)),
      wavelength: Math.max(2, Math.min(1000, minDim / 10))};
  }

  static getShaderParams(params) {
    return gabor2DParameters(params);
  }

  static getParameterMetadata() {
    return [
      { name: 'amplitude', displayName: 'Amplitude', label: 'A_0', type: 'number', default: 1.0, min: -1000, max: 1000, step: 0.1 },
      ...centerParameters2D(),
      { name: 'sigmaX', displayName: 'Sigma X', label: '\\sigma_x', type: 'number', default: 20.0, min: 0.5, max: 1000, step: 1, unit: 'pixels' },
      { name: 'sigmaY', displayName: 'Sigma Y', label: '\\sigma_y', type: 'number', default: 20.0, min: 0.5, max: 1000, step: 1, unit: 'pixels' },
      { name: 'wavelength', displayName: 'Wavelength', label: '\\lambda', type: 'number', default: 15.0, min: 2, max: 1000, step: 1, unit: 'pixels' },
      { name: 'rotation', displayName: 'Rotation', label: '\\theta', type: 'number', default: 0.0, min: -Math.PI, max: Math.PI, step: 0.01, unit: 'rad' },
      { name: 'phase', displayName: 'Phase', label: '\\phi_0', type: 'number', default: 0.0, min: -Math.PI, max: Math.PI, step: 0.01, unit: 'rad' },
    ];
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const { real } = this.generateComplex(xIndices, yIndices, dimX, dimY, zeroCentered);
    return real;
  }

  // DANGEROUS ALTERNATIVE CODEPATH: retained Float64 array-model API/reference,
  // not a live or saved rendering fallback. Compare independently with the GPU;
  // remove only when the array-model API no longer requires direct generation.
  generateComplex(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const { centerX, centerY, sigmaX, sigmaY, wavelength, rotation } = this.params;
    const { real, imag } = planeWaveSamples(xIndices, yIndices, { ...this.params, width: wavelength });
    const [cosR, sinR] = rotationDirection(rotation);

    for (let i = 0; i < real.length; i++) {
      const dx = xIndices[i] - centerX;
      const dy = yIndices[i] - centerY;
      // Rotate to aligned axes
      const xp = dx * cosR + dy * sinR;
      const yp = -dx * sinR + dy * cosR;
      // Gaussian envelope
      const nx = xp / sigmaX, ny = yp / sigmaY;
      const envelope = Math.exp(-Math.PI * (nx * nx + ny * ny));
      real[i] *= envelope;
      imag[i] *= envelope;
    }

    return { real, imag };
  }

  getRange() {
    const { amplitude } = this.params;
    const absAmp = Math.abs(amplitude);
    return { min: -absAmp, max: absAmp };
  }

  getEquation(variables = ['x', 'y']) {
    return gabor2DEquation(this.params, variables);
  }

  getLatexEquation(variables = ['x', 'y'], { formatNumber } = {}) {
    return gabor2DEquation(this.params, variables, true, formatNumber);
  }

  getDisplayName() { return 'Gabor 2D'; }

  static getHandleMetadata() {
    return {
      verticalLines: [
        { id: 'centerX', paramName: 'centerX', label: 'Center X', position: (p) => p.centerX ?? 0 },
      ],
      horizontalLines: [
        { id: 'centerY', paramName: 'centerY', label: 'Center Y', position: (p) => p.centerY ?? 0 },
      ],
      rotatedLines: [
        {
          id: 'sigmaX',
          paramName: 'sigmaX',
          label: 'Sigma X',
          symmetric: true, measureOnSignal: true,
          centerParams: ['centerX', 'centerY'],
          angleParam: 'rotation',
          orientation: 'width',
          position: (params) => params.sigmaX ?? 20,
          computeParam: (dist) => Math.max(0.5, Math.abs(dist)),
        },
        {
          id: 'sigmaY',
          paramName: 'sigmaY',
          label: 'Sigma Y',
          symmetric: true, measureOnSignal: true,
          centerParams: ['centerX', 'centerY'],
          angleParam: 'rotation',
          orientation: 'height',
          position: (params) => params.sigmaY ?? 20,
          computeParam: (dist) => Math.max(0.5, Math.abs(dist)),
        },
        // A full carrier cycle parallel to the local x axis. The Gaussian
        // scales and the phase at the center are independent of this pitch.
        {
          id: 'wavelength', paramName: 'wavelength', label: 'Wavelength',
          symmetric: true, measureOnSignal: true, spanLabel: 'One carrier cycle',
          angleParam: 'rotation', orientation: 'width', showSpan: true,
          position: p => p.wavelength ?? 15, computeParam: d => Math.max(2, Math.abs(d)),
        },
      ],
      rotationHandles: [
        {
          id: 'rotation',
          paramName: 'rotation',
          label: 'Rotation',
          centerParams: ['centerX', 'centerY'],
          radiusParam: 'sigmaX',
          position: (params) => params.rotation ?? 0,
        },
      ],
    };
  }

  static isBipolar() { return true; }
  static isComplex() { return true; }

  clone() { return new Gabor2D({ ...this.params }); }
}


// ─── Chirp (Complex) ───────────────────────────────────────────────────────────

/**
 * Chirp2D - Complex 2D Chirp
 *
 * f(x,y) = A₀ · exp(+iπα(x'² + y'²))
 *
 * where x' = (x-x₀)cosθ + (y-y₀)sinθ, y' = -(x-x₀)sinθ + (y-y₀)cosθ
 *
 * A separable quadratic phase signal. The chirp rate α controls the
 * frequency sweep rate (cycles/pixel²). Supports axis rotation.
 *
 * Parameters:
 * - amplitude (A₀): Peak amplitude
 * - centerX (x₀), centerY (y₀): Center position
 * - chirpRate (α): Quadratic phase coefficient (cycles/pixel²)
 * - rotation (θ): Orientation of chirp axes
 */
export class Chirp2D extends FunctionTerm2D {
  static shaderType = 'chirp2d';

  constructor(params = {}) {
    super('chirp2d', chirp2DParameters(params));
  }

  static getDefaultParams(dimX = 256, dimY = dimX) {
    const minDim = Math.min(dimX, dimY);
    // About 2.5 cycles from center to the shorter axis edge, capped at
    // the UI rate limit for small grids. This is a default, not a model clamp.
    const defaultRate = Math.min(0.1, 20 / (minDim * minDim));
    return {
      amplitude: 1.0,
      centerX: 0, centerY: 0,
      chirpRateX: defaultRate,
      chirpRateY: defaultRate,
      rotation: 0.0,
    };
  }

  static getShaderParams(params) {
    return chirp2DParameters(params);
  }

  static getParameterMetadata() {
    return [
      { name: 'amplitude', displayName: 'Amplitude', label: 'A_0', type: 'number', default: 1.0, min: -1000, max: 1000, step: 0.1 },
      ...centerParameters2D(),
      { name: 'chirpRateX', displayName: 'Chirp Rate X', label: '\\alpha_x', type: 'number', default: 0.001, min: -0.1, max: 0.1, step: 0.0001, unit: 'cy/px²' },
      { name: 'chirpRateY', displayName: 'Chirp Rate Y', label: '\\alpha_y', type: 'number', default: 0.001, min: -0.1, max: 0.1, step: 0.0001, unit: 'cy/px²' },
      { name: 'rotation', displayName: 'Rotation', label: '\\theta', type: 'number', default: 0.0, min: -Math.PI, max: Math.PI, step: 0.01, unit: 'rad' },
    ];
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const { real } = this.generateComplex(xIndices, yIndices, dimX, dimY, zeroCentered);
    return real;
  }

  generateComplex(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const { amplitude, centerX, centerY, chirpRateX, chirpRateY, rotation } = this.params;
    const size = xIndices.length;
    const real = new Float64Array(size);
    const imag = new Float64Array(size);

    const cosR = Math.cos(rotation);
    const sinR = Math.sin(rotation);
    const piAlphaX = Math.PI * chirpRateX;
    const piAlphaY = Math.PI * chirpRateY;

    for (let i = 0; i < size; i++) {
      const dx = xIndices[i] - centerX;
      const dy = yIndices[i] - centerY;
      // Rotate to aligned axes
      const xp = dx * cosR + dy * sinR;
      const yp = -dx * sinR + dy * cosR;
      const phase = piAlphaX * xp * xp + piAlphaY * yp * yp;
      real[i] = amplitude * Math.cos(phase);
      imag[i] = amplitude * Math.sin(phase);
    }

    return { real, imag };
  }

  getRange() {
    const { amplitude } = this.params;
    const absAmp = Math.abs(amplitude);
    return { min: -absAmp, max: absAmp };
  }

  getEquation(variables = ['x','y']) {
    return chirp2DEquation(this.params, 'complex', variables);
  }

  getLatexEquation(variables = ['x','y'], { formatNumber } = {}) {
    return chirp2DEquation(this.params, 'complex', variables, true, formatNumber);
  }

  getDisplayName() { return 'Chirp 2D'; }

  // On either rotated axis the phase first changes by ±π when |α|d² = 1.
  // At α = 0 the distance is infinite, so there is no line on the plot.
  static chirpRateToWidth(rate) {
    return 1 / Math.sqrt(Math.abs(rate));
  }

  static widthToChirpRate(width, currentRate = 0) {
    // Width expresses magnitude; dragging must preserve the sweep direction.
    const distance = Math.max(1, Math.abs(width));
    const magnitude = Math.min(0.1, 1 / distance / distance);
    return currentRate < 0 ? -magnitude : magnitude;
  }

  static getHandleMetadata() {
    return {
      verticalLines: [
        { id: 'centerX', paramName: 'centerX', label: 'Center X', position: (p) => p.centerX ?? 0 },
      ],
      horizontalLines: [
        { id: 'centerY', paramName: 'centerY', label: 'Center Y', position: (p) => p.centerY ?? 0 },
      ],
      rotatedLines: [
        {
          id: 'chirpRateX',
          paramName: 'chirpRateX',
          label: 'Chirp Rate X',
          symmetric: true, measureOnSignal: true, showSpan: true, spanLabel: 'First half-cycle',
          centerParams: ['centerX', 'centerY'],
          angleParam: 'rotation',
          orientation: 'width',
          position: (params) => Chirp2D.chirpRateToWidth(params.chirpRateX ?? 0.001),
          computeParam: (dist, params) => Chirp2D.widthToChirpRate(dist, params.chirpRateX),
        },
        {
          id: 'chirpRateY',
          paramName: 'chirpRateY',
          label: 'Chirp Rate Y',
          symmetric: true, measureOnSignal: true, showSpan: true, spanLabel: 'First half-cycle',
          centerParams: ['centerX', 'centerY'],
          angleParam: 'rotation',
          orientation: 'height',
          position: (params) => Chirp2D.chirpRateToWidth(params.chirpRateY ?? 0.001),
          computeParam: (dist, params) => Chirp2D.widthToChirpRate(dist, params.chirpRateY),
        },
      ],
      rotationHandles: [
        {
          id: 'rotation',
          paramName: 'rotation',
          label: 'Rotation',
          centerParams: ['centerX', 'centerY'],
          radiusParam: null,  // Use fixed radius since chirp rate doesn't map to spatial extent
          position: (params) => params.rotation ?? 0,
        },
      ],
    };
  }

  static isBipolar() { return true; }
  static isComplex() { return true; }

  clone() { return new Chirp2D({ ...this.params }); }
}


// ─── Chirp Sine ────────────────────────────────────────────────────────────────

/**
 * ChirpSine2D - Sine chirp: A₀ · sin(πα(x'² + y'²))
 *
 * The real-valued sine component of the complex chirp.
 * Equivalent to the imaginary part of Chirp2D.
 */
export class ChirpSine2D extends FunctionTerm2D {
  static shaderType = 'chirpsine2d';

  constructor(params = {}) {
    super('chirp-sine2d', chirp2DParameters(params));
  }

  static getDefaultParams(dimX, dimY) {
    return Chirp2D.getDefaultParams(dimX, dimY);
  }

  static getShaderParams(params, { dimX, dimY }) {
    return Chirp2D.getShaderParams(params, { dimX, dimY });
  }

  static getParameterMetadata() {
    return Chirp2D.getParameterMetadata();
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const { amplitude, centerX, centerY, chirpRateX, chirpRateY, rotation } = this.params;
    const size = xIndices.length;
    const result = new Float64Array(size);

    const cosR = Math.cos(rotation);
    const sinR = Math.sin(rotation);
    const piAlphaX = Math.PI * chirpRateX;
    const piAlphaY = Math.PI * chirpRateY;

    for (let i = 0; i < size; i++) {
      const dx = xIndices[i] - centerX;
      const dy = yIndices[i] - centerY;
      const xp = dx * cosR + dy * sinR;
      const yp = -dx * sinR + dy * cosR;
      const phase = piAlphaX * xp * xp + piAlphaY * yp * yp;
      result[i] = amplitude * Math.sin(phase);
    }
    return result;
  }

  getRange() {
    const { amplitude } = this.params;
    const absAmp = Math.abs(amplitude);
    return { min: -absAmp, max: absAmp };
  }

  getEquation(variables = ['x','y']) {
    return chirp2DEquation(this.params, 'sin', variables);
  }

  getLatexEquation(variables = ['x','y'], { formatNumber } = {}) {
    return chirp2DEquation(this.params, 'sin', variables, true, formatNumber);
  }

  getDisplayName() { return 'Chirp (sin)'; }

  static getHandleMetadata() { return Chirp2D.getHandleMetadata(); }
  static isBipolar() { return true; }

  clone() { return new ChirpSine2D({ ...this.params }); }
}


// ─── Chirp Cosine ──────────────────────────────────────────────────────────────

/**
 * ChirpCosine2D - Cosine chirp: A₀ · cos(πα(x'² + y'²))
 *
 * The real-valued cosine component of the complex chirp.
 * Equivalent to the real part of Chirp2D.
 */
export class ChirpCosine2D extends FunctionTerm2D {
  static shaderType = 'chirpcosine2d';

  constructor(params = {}) {
    super('chirp-cosine2d', chirp2DParameters(params));
  }

  static getDefaultParams(dimX, dimY) {
    return Chirp2D.getDefaultParams(dimX, dimY);
  }

  static getShaderParams(params, { dimX, dimY }) {
    return Chirp2D.getShaderParams(params, { dimX, dimY });
  }

  static getParameterMetadata() {
    return Chirp2D.getParameterMetadata();
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const { amplitude, centerX, centerY, chirpRateX, chirpRateY, rotation } = this.params;
    const size = xIndices.length;
    const result = new Float64Array(size);

    const cosR = Math.cos(rotation);
    const sinR = Math.sin(rotation);
    const piAlphaX = Math.PI * chirpRateX;
    const piAlphaY = Math.PI * chirpRateY;

    for (let i = 0; i < size; i++) {
      const dx = xIndices[i] - centerX;
      const dy = yIndices[i] - centerY;
      const xp = dx * cosR + dy * sinR;
      const yp = -dx * sinR + dy * cosR;
      const phase = piAlphaX * xp * xp + piAlphaY * yp * yp;
      result[i] = amplitude * Math.cos(phase);
    }
    return result;
  }

  getRange() {
    const { amplitude } = this.params;
    const absAmp = Math.abs(amplitude);
    return { min: -absAmp, max: absAmp };
  }

  getEquation(variables = ['x','y']) {
    return chirp2DEquation(this.params, 'cos', variables);
  }

  getLatexEquation(variables = ['x','y'], { formatNumber } = {}) {
    return chirp2DEquation(this.params, 'cos', variables, true, formatNumber);
  }

  getDisplayName() { return 'Chirp (cos)'; }

  static getHandleMetadata() { return Chirp2D.getHandleMetadata(); }
  static isBipolar() { return true; }

  clone() { return new ChirpCosine2D({ ...this.params }); }
}
