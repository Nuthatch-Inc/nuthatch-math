import { multiArmParameters, multiArmPickerParams, generateMultiArm, multiArmEquation, multiArmHandles } from './multiArm.js';
import { eApertureParameters, eApertureValue, eApertureEquation } from './eAperture.js';
import { rotationDirection } from '../../grid.js';
import { cassegrainParameters, cassegrainShaderParameters } from './cassegrainParameters.js';
import { cassegrainEquation } from './cassegrainEquation.js';
import { circularApertureProfile } from './circularApertureProfile.js';
import { coordinatesAreFlat } from './coordinateLayout2D.js';
import { gaussian2DValue } from './gaussian2DValue.js';
import { circularApertureParameters } from './circularApertureParameters.js';
import { circularApertureEquation } from './circularApertureEquation.js';
import { rectangle2DParameters } from './rectangle2DParameters.js';
import { projectedEdgeModel } from './projectedEdges.js';
import { rectangle2DEquation } from './rectangle2DEquation.js';
import { gaussian2DParameters } from './gaussian2DParameters.js';
import { gaussian2DEquation } from './gaussian2DEquation.js';
import { gradient2DParameters } from './gradient2DParameters.js';
import { gradient2DEquation } from './gradient2DEquation.js';
import { fmt, fmtLatex, fmtWithOffset } from '../equationFormatting.js';
/**
 * 2D Aperture Functions (Cylinder, Rectangle, etc.)
 *
 * These are filled circular and rectangular apertures commonly used
 * in optics and signal processing.
 */

import { FunctionTerm2D, centerParameters2D } from './base.js';


/**
 * Cylinder2D - Filled circular aperture (CYL function)
 *
 * CYL(r/d₀) = 1 if r < d₀/2, 0 otherwise
 *
 * Produces 1.0 inside the circle of diameter d₀, 0.0 outside.
 * At the boundary (r = d₀/2), amplitude is 0.5 (consistent with RECT).
 *
 * Parameters: amplitude (A₀), centerX (x₀), centerY (y₀), width (d₀ = diameter)
 *
 * Note: The internal parameter "width" represents the full DIAMETER of the circle,
 * following the convention established in the book where d₀ is the scale parameter.
 */
export class Cylinder2D extends FunctionTerm2D {
  /** Shader function identifier used by WebGLSignalAccumulator */
  static shaderType = 'cylinder';

  constructor(params = {}) {
    super('cylinder', circularApertureParameters(params));
  }

  /**
   * Transform JS params to shader-ready params.
   * The shader expects radius, not diameter.
   * @param {Object} params - The term's params
   * @param {Object} dimensions - { dimX, dimY }
   * @returns {Object} Shader-ready params
   */
  static getShaderParams(params) {
    const { width, ...rest } = circularApertureParameters(params);
    const radius = width / 2;
    if (radius < 2 ** -126 || !Number.isFinite(Math.fround(radius))) {
      throw new RangeError('Cylinder radius must be representable in GPU Float32.');
    }
    return { ...rest, radius };
  }

  /**
   * Get default parameters for this function type.
   * @param {number} dimX - Dimension X
   * @param {number} dimY - Dimension Y
   * @returns {Object} Default parameters
   */
  static getDefaultParams(dimX, dimY) {
    return {
      amplitude: 1.0,
      centerX: 0,
      centerY: 0,
      width: Math.min(2000, Math.max(0.1, Math.min(dimX, dimY) / 2))  // diameter
    };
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
      ...centerParameters2D(),
      {
        name: 'width',
        displayName: 'Diameter',
        label: 'd_0',
        type: 'number',
        default: 64.0,
        min: 0.1,
        max: 2000,
        step: 1
      }
    ];
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const { amplitude, centerX, centerY, width } = this.params;
    // width is the diameter, so radius = width/2

    const size = xIndices.length;
    const result = new Float64Array(size);

    for (let i = 0; i < size; i++) {
      const dx = xIndices[i] - centerX;
      const dy = yIndices[i] - centerY;
      const coverage = circularApertureProfile(dx, dy, width);
      result[i] = coverage === 0 ? 0 : amplitude * coverage;
    }

    return result;
  }

  /**
   * Get the analytical min/max range of this function.
   * Cylinder is either 0 (outside) or amplitude (inside).
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0
      ? { min: 0, max: amplitude }
      : { min: amplitude, max: 0 };
  }

  getEquation(variables = ['x', 'y']) {
    return circularApertureEquation('CYL', this.params, variables);
  }

  getLatexEquation(variables = ['x', 'y'], { formatNumber } = {}) {
    return circularApertureEquation('CYL', this.params, variables, true, formatNumber);
  }

  getDisplayName() {
    return 'Cylinder';
  }

  /**
   * Get metadata for interactive draggable handles.
   * Used by Thumbnail2DWithHandles to render parameter adjustment UI.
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
        {
          id: 'width',
          paramName: 'width',
          label: 'Diameter',
          symmetric: true,
          position: (params, dimX, dimY) => {
            const centerX = params.centerX ?? 0;
            const width = params.width ?? 64;
            return centerX + width / 2; // Position at edge (radius = width/2)
          },
          computeParam: (newX, currentParams) => {
            const dist = newX - (currentParams.centerX ?? 0);
            return Math.min(2000, Math.max(0.1, 2 * dist)); // width = 2 * distance from center
          },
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
      rotatedLines: [],
      rotationHandles: [],
    };
  }

  static isBipolar() {
    return true; // Amplitude can be negative
  }
}

/**
 * Rectangle2D - Filled rectangular aperture with optional rotation
 *
 * Produces amplitude inside, half amplitude on edges, quarter on corners,
 * and zero outside (product of midpoint-valued 1D rectangles).
 * Parameters: amplitude, centerX, centerY, width, height, rotation
 *
 * The rotation parameter rotates the rectangle about its center.
 * Rotation is in radians, counterclockwise positive.
 */
export class Rectangle2D extends FunctionTerm2D {
  /** Shader function identifier used by WebGLSignalAccumulator */
  static shaderType = 'rectangle';
  static getPickerParams = this.getDefaultParams;

  constructor(params = {}) {
    super('rect-aperture', rectangle2DParameters(params));
  }

  /**
   * Transform JS params to shader-ready params.
   * Params pass through directly for Rectangle.
   */
  static getShaderParams(params) {
    return rectangle2DParameters(params);
  }

  /**
   * Get default parameters for this function type.
   */
  static getDefaultParams(dimX = 256, dimY = dimX) {
    return {
      amplitude: 1.0,
      centerX: 0,
      centerY: 0,
      width: Math.max(.1, Math.min(1000, dimX / 4)),
      height: Math.max(.1, Math.min(1000, dimY / 4)),
      rotation: 0
    };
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
      ...centerParameters2D(),
      {
        name: 'width',
        displayName: 'Width',
        label: 'w',
        type: 'number',
        default: 64.0,
        min: 0.1,
        max: 1000,
        step: 1
      },
      {
        name: 'height',
        displayName: 'Height',
        label: 'h',
        type: 'number',
        default: 64.0,
        min: 0.1,
        max: 1000,
        step: 1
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
      }
    ];
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const { amplitude } = this.params;
    const result = new Float64Array(xIndices.length);

    // DANGEROUS ALTERNATIVE CODEPATH: retained Float64 model/reference API.
    // Live/saved native rendering uses the GPU. Both are checked against
    // independent midpoint-rectangle products.
    const { x0, y0, nx, ny, u, v, strip } = projectedEdgeModel(this.params);
    const midpoint = d => d > 0 ? 1 : d === 0 ? .5 : 0;
    for (let i = 0; i < result.length; i++) {
      const x = xIndices[i] - x0, y = yIndices[i] - y0;
      const a = nx * x + ny * y, b = nx * y - ny * x;
      const fx = midpoint(strip(a, b, u));
      const fy = midpoint(strip(b, -a, v));
      result[i] = fx === 0 || fy === 0 ? 0 : amplitude * fx * fy;
    }
    return result;
  }

  /**
   * Get the analytical min/max range of this function.
   * Midpoint boundary values lie between 0 and amplitude.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0
      ? { min: 0, max: amplitude }
      : { min: amplitude, max: 0 };
  }

  getEquation(variables = ['x','y']) {
    return rectangle2DEquation(this.params, variables);
  }

  getLatexEquation(variables = ['x','y'], { formatNumber } = {}) {
    return rectangle2DEquation(this.params, variables, true, formatNumber);
  }

  getDisplayName() {
    return 'Rectangle';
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
          label: 'Width',
          symmetric: true,
          centerParams: ['centerX', 'centerY'],
          angleParam: 'rotation',
          orientation: 'width',
          position: (params, dimX) => (params.width ?? dimX / 2) / 2,
          computeParam: (newDistance) => Math.max(0.1, 2 * newDistance),
        },
        {
          id: 'height',
          paramName: 'height',
          label: 'Height',
          symmetric: true,
          centerParams: ['centerX', 'centerY'],
          angleParam: 'rotation',
          orientation: 'height',
          position: (params, dimX, dimY) => (params.height ?? dimY / 2) / 2,
          computeParam: (newDistance) => Math.max(0.1, 2 * newDistance),
        },
      ],
      rotationHandles: [
        {
          id: 'rotation',
          paramName: 'rotation',
          label: 'Rotation',
          centerParams: ['centerX', 'centerY'],
          radiusParam: 'width', // Use width as the handle radius
          position: (params) => params.rotation ?? 0,
        },
      ],
    };
  }

  static isBipolar() {
    return true;
  }
}

/**
 * Cassegrain2D - Annular (ring) aperture with central obscuration
 *
 * CASS(r; d_o, d_i) = CYL(r/d_o) - CYL(r/d_i)
 *
 * Produces 1.0 in the annular region between inner and outer diameters, 0.0 elsewhere.
 * Models telescope pupils with central obscuration (Cassegrain, Schmidt-Cassegrain, etc.)
 *
 * Parameters: amplitude (A₀), centerX (x₀), centerY (y₀), width (d_o = outer diameter), width2 (d_i = inner diameter)
 */
export class Cassegrain2D extends FunctionTerm2D {
  /** Shader function identifier used by WebGLSignalAccumulator */
  static shaderType = 'cassegrain';

  constructor(params = {}) {
    super('cassegrain', cassegrainParameters(params));
  }

  /**
   * Transform JS params to shader-ready params.
   * The shader expects outerRadius/innerRadius, not diameters.
   */
  static getShaderParams(params) { return cassegrainShaderParameters(params); }

  /**
   * Get default parameters for this function type.
   */
  static getDefaultParams(dimX=256, dimY=256) {
    return {
      amplitude: 1.0,
      centerX: 0,
      centerY: 0,
      width: Math.min(2000, Math.max(.1, Math.min(dimX, dimY) / 2)),   // outer diameter
      width2: Math.min(2000, Math.max(.1, Math.min(dimX, dimY) / 2)) / 2   // inner diameter
    };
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
      ...centerParameters2D(),
      {
        name: 'width',
        displayName: 'Outer Diameter',
        label: 'd_o',
        type: 'number',
        default: 64.0,
        min: 0.1,
        max: 2000,
        step: 1
      },
      {
        name: 'width2',
        displayName: 'Inner Diameter',
        label: 'd_i',
        type: 'number',
        default: 32.0,
        min: 0,
        max: 2000,
        step: 1
      }
    ];
  }

  // DANGEROUS ALTERNATIVE CODEPATH: retained Float64 model API, independently
  // checked against GPU generation. Never used to refine the app on release.
  generate(xIndices, yIndices, dimX, dimY) {
    const p = cassegrainParameters(this.params);
    const flat = coordinatesAreFlat(xIndices, yIndices, dimX, dimY);
    const result = new Float64Array(dimX * dimY);
    for (let row=0;row<dimY;row++) for (let col=0;col<dimX;col++) {
      const i=row*dimX+col, x=xIndices[flat?i:col]-p.centerX, y=yIndices[flat?i:row]-p.centerY;
      const outer=circularApertureProfile(x,y,p.width);
      const inner=p.width2>0?circularApertureProfile(x,y,p.width2):0;
      result[i]=outer===inner?0:p.amplitude*(outer-inner);
    }
    return result;
  }

  /**
   * Get the analytical min/max range of this function.
   * Half-amplitude edges lie within the same zero-to-amplitude bounds.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0
      ? { min: 0, max: amplitude }
      : { min: amplitude, max: 0 };
  }

  getEquation(variables) { return cassegrainEquation(this.params, variables); }
  getLatexEquation(variables, { formatNumber } = {}) { return cassegrainEquation(this.params, variables, true, formatNumber); }

  getDisplayName() {
    return 'Cassegrain';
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
        {
          id: 'width',
          paramName: 'width',
          label: 'Outer Dia',
          symmetric: true,
          position: (params, dimX, dimY) => {
            const centerX = params.centerX ?? 0;
            const width = params.width ?? 64;
            return centerX + width / 2;
          },
          computeParam: (newX, currentParams) => {
            const dist = newX - (currentParams.centerX ?? 0);
            return Math.max(.1, currentParams.width2 ?? 32, 2 * dist);
          },
        },
        {
          id: 'width2',
          paramName: 'width2',
          label: 'Inner Dia',
          symmetric: true,
          position: (params, dimX, dimY) => {
            const centerX = params.centerX ?? 0;
            const width2 = params.width2 ?? 32;
            return centerX + width2 / 2;
          },
          computeParam: (newX, currentParams) => {
            const dist = Math.max(0, newX - (currentParams.centerX ?? 0));
            return Math.min(currentParams.width ?? 64, 2 * dist);
          },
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
      rotatedLines: [],
      rotationHandles: [],
    };
  }

  static isBipolar() {
    return true; // Amplitude can be negative
  }
}

/**
 * Gaussian2D - 2D Gaussian function with optional rotation
 *
 * g(x,y) = A * exp(-((x'-cx)²/(2σx²) + (y'-cy)²/(2σy²)))
 * where x', y' are rotated coordinates
 *
 * The rotation parameter rotates the Gaussian about its center.
 * Rotation is in radians, counterclockwise positive.
 */
export class Gaussian2D extends FunctionTerm2D {
  /** Shader function identifier used by WebGLSignalAccumulator */
  static shaderType = 'gaussian2d';
  static getPickerParams = this.getDefaultParams;

  constructor(params = {}) {
    super('gaussian2d', gaussian2DParameters(params));
  }

  /**
   * Transform JS params to shader-ready params.
   * Params pass through directly for Gaussian.
   */
  static getShaderParams(params) {
    return gaussian2DParameters(params);
  }

  /**
   * Get default parameters for this function type.
   */
  static getDefaultParams(dimX = 128, dimY = dimX) {
    return {
      amplitude: 1.0,
      centerX: 0,
      centerY: 0,
      sigmaX: Math.max(.1, Math.min(1000, dimX / 8)),
      sigmaY: Math.max(.1, Math.min(1000, dimY / 8)),
      rotation: 0
    };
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
      ...centerParameters2D(),
      {
        name: 'sigmaX',
        displayName: 'Sigma X',
        label: '\\sigma_x',
        type: 'number',
        default: 16.0,
        min: 0.1,
        max: 1000,
        step: 0.5
      },
      {
        name: 'sigmaY',
        displayName: 'Sigma Y',
        label: '\\sigma_y',
        type: 'number',
        default: 16.0,
        min: 0.1,
        max: 1000,
        step: 0.5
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
      }
    ];
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const { amplitude, centerX, centerY, sigmaX, sigmaY, rotation } = this.params;
    const size = xIndices.length;
    const result = new Float64Array(size);

    const [cosR, sinR] = rotationDirection(rotation);

    for (let i = 0; i < size; i++) {
      // Translate to center
      const dx = xIndices[i] - centerX;
      const dy = yIndices[i] - centerY;

      // Rotate into Gaussian's local coordinate system
      const localX = dx * cosR + dy * sinR;
      const localY = -dx * sinR + dy * cosR;

      result[i] = amplitude * gaussian2DValue(localX, localY, sigmaX, sigmaY);
    }

    return result;
  }

  /**
   * Get the analytical min/max range of this function.
   * Gaussian is continuous from 0 (at infinity) to amplitude (at center).
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0
      ? { min: 0, max: amplitude }
      : { min: amplitude, max: 0 };
  }

  getEquation(variables = ['x','y']) {
    return gaussian2DEquation(this.params, variables);
  }

  getLatexEquation(variables = ['x','y'], { formatNumber } = {}) {
    return gaussian2DEquation(this.params, variables, true, formatNumber);
  }

  getDisplayName() {
    return 'Gaussian';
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
          id: 'sigmaX',
          paramName: 'sigmaX',
          label: 'Sigma X',
          symmetric: true,
          centerParams: ['centerX', 'centerY'],
          angleParam: 'rotation',
          orientation: 'width',
          position: (params) => {
            const sigmaX = params.sigmaX ?? 16;
            return sigmaX; // Distance from center along rotated X axis
          },
          computeParam: (dist) => Math.max(0.1, Math.abs(dist)),
        },
        {
          id: 'sigmaY',
          paramName: 'sigmaY',
          label: 'Sigma Y',
          symmetric: true,
          centerParams: ['centerX', 'centerY'],
          angleParam: 'rotation',
          orientation: 'height',
          position: (params) => {
            const sigmaY = params.sigmaY ?? 16;
            return sigmaY; // Distance from center along rotated Y axis
          },
          computeParam: (dist) => Math.max(0.1, Math.abs(dist)),
        },
      ],
      rotationHandles: [
        {
          id: 'rotation',
          paramName: 'rotation',
          label: 'Rotation',
          centerParams: ['centerX', 'centerY'],
          radiusParam: 'sigmaX', // Use sigmaX as the handle radius
          position: (params) => params.rotation ?? 0,
        },
      ],
    };
  }

  static isBipolar() {
    return true;
  }
}

/**
 * MultiArm2D - Arrays of filled circles arranged radially
 *
 * Creates numArms arms, each with numApertures filled circles spaced by 'spacing'
 * along the arm direction. Arms are evenly distributed around the center.
 *
 * Based on Java SignalShow MultiArmFunctionTerm2D.
 *
 * Parameters: amplitude, centerX, centerY, radius, spacing, numArms, numApertures
 */
export class MultiArm2D extends FunctionTerm2D {
  /** Shader function identifier used by WebGLSignalAccumulator */
  static shaderType = 'multiarm';

  static getPickerParams(dimX, dimY) {
    return multiArmPickerParams(dimX, dimY, false);
  }

  constructor(params = {}) {
    super('multi-arm', multiArmParameters(params, false));
  }

  /**
   * Transform JS params to shader-ready params.
   */
  static getShaderParams(params) {
    return multiArmParameters(params, false, true);
  }

  /**
   * Get default parameters for this function type.
   */
  static getDefaultParams(dimX, dimY) {
    return {
      amplitude: 1.0,
      centerX: 0,
      centerY: 0,
      radius: 6.0,
      spacing: 16.0,
      numArms: 3,
      numApertures: 3,
      rotation: 0.0
    };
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
      ...centerParameters2D(),
      {
        name: 'radius',
        displayName: 'Radius',
        label: 'r',
        type: 'number',
        default: 6.0,
        min: 0.1,
        max: 500,
        step: 1
      },
      {
        name: 'spacing',
        displayName: 'Spacing',
        label: 's',
        type: 'number',
        default: 16.0,
        min: 1,
        max: 1000,
        step: 1
      },
      {
        name: 'numArms',
        displayName: 'Number of Arms',
        label: 'N_{arms}',
        type: 'integer',
        default: 3,
        min: 1,
        max: 100,
        step: 1
      },
      {
        name: 'numApertures',
        displayName: 'Apertures per Arm',
        label: 'N_{ap}',
        type: 'integer',
        default: 3,
        min: 1,
        max: 100,
        step: 1
      },
      { name: 'rotation', displayName: 'Rotation', label: '\\theta', type: 'number',
        default: 0, min: -Math.PI, max: Math.PI, step: .01, unit: 'rad' }
    ];
  }

  generate(xs, ys, dimX = xs.length, dimY = 1) {
    return generateMultiArm(this.params, false, xs, ys, dimX, dimY);
  }

  /**
   * Get the analytical min/max range of this function.
   * MultiArm is either 0 (outside all apertures) or amplitude (inside any aperture).
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0
      ? { min: 0, max: amplitude }
      : { min: amplitude, max: 0 };
  }

  getEquation(variables = ['x', 'y']) {
    return multiArmEquation(this.params, false, variables);
  }

  getLatexEquation(variables = ['x', 'y'], { formatNumber } = {}) {
    return multiArmEquation(this.params, false, variables, true, formatNumber);
  }

  getDisplayName() {
    return 'Multi-Arm';
  }

  static getHandleMetadata() { return multiArmHandles(false); }

  static isBipolar() {
    return true;
  }
}

/**
 * CassegrainMultiArm2D - Arrays of annuli (ring apertures) arranged radially
 *
 * Like MultiArm2D, but each aperture is a Cassegrain (annulus) instead of a filled circle.
 *
 * Based on Java SignalShow CassegrainMultiArmFunctionTerm2D.
 *
 * Parameters: amplitude, centerX, centerY, outerRadius, innerRadius, spacing, numArms, numApertures
 */
export class CassegrainMultiArm2D extends FunctionTerm2D {
  /** Shader function identifier used by WebGLSignalAccumulator */
  static shaderType = 'cassegrainmultiarm';

  static getPickerParams(dimX, dimY) {
    return multiArmPickerParams(dimX, dimY, true);
  }

  constructor(params = {}) {
    super('cassegrain-multi-arm', multiArmParameters(params, true));
  }

  /**
   * Transform JS params to shader-ready params.
   */
  static getShaderParams(params) {
    return multiArmParameters(params, true, true);
  }

  /**
   * Get default parameters for this function type.
   */
  static getDefaultParams(dimX, dimY) {
    return {
      amplitude: 1.0,
      centerX: 0,
      centerY: 0,
      outerRadius: 6.0,
      innerRadius: 3.0,
      spacing: 16.0,
      numArms: 3,
      numApertures: 3,
      rotation: 0.0
    };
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
      ...centerParameters2D(),
      {
        name: 'outerRadius',
        displayName: 'Outer Radius',
        label: 'r_o',
        type: 'number',
        default: 6.0,
        min: 0.1,
        max: 500,
        step: 1
      },
      {
        name: 'innerRadius',
        displayName: 'Inner Radius',
        label: 'r_i',
        type: 'number',
        default: 3.0,
        min: 0,
        max: 500,
        step: 1
      },
      {
        name: 'spacing',
        displayName: 'Spacing',
        label: 's',
        type: 'number',
        default: 16.0,
        min: 1,
        max: 1000,
        step: 1
      },
      {
        name: 'numArms',
        displayName: 'Number of Arms',
        label: 'N_{arms}',
        type: 'integer',
        default: 3,
        min: 1,
        max: 100,
        step: 1
      },
      {
        name: 'numApertures',
        displayName: 'Apertures per Arm',
        label: 'N_{ap}',
        type: 'integer',
        default: 3,
        min: 1,
        max: 100,
        step: 1
      },
      {
        name: 'rotation',
        displayName: 'Rotation',
        label: '\\theta',
        type: 'number',
        default: 0.0,
        min: -Math.PI,
        max: Math.PI,
        step: 0.01, unit: 'rad'
      }
    ];
  }

  generate(xs, ys, dimX = xs.length, dimY = 1) {
    return generateMultiArm(this.params, true, xs, ys, dimX, dimY);
  }

  /**
   * Get the analytical min/max range of this function.
   * CassegrainMultiArm is either 0 (outside all apertures or in center) or amplitude (in annular region).
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0
      ? { min: 0, max: amplitude }
      : { min: amplitude, max: 0 };
  }

  getEquation(variables = ['x', 'y']) {
    return multiArmEquation(this.params, true, variables);
  }

  getLatexEquation(variables = ['x', 'y'], { formatNumber } = {}) {
    return multiArmEquation(this.params, true, variables, true, formatNumber);
  }

  getDisplayName() {
    return 'Cassegrain Multi-Arm';
  }

  static getHandleMetadata() { return multiArmHandles(true); }

  static isBipolar() {
    return true;
  }
}

/**
 * EAperture2D - Letter "E" shaped aperture
 *
 * Creates an E-shaped aperture composed of three rectangles:
 * 1. Main rectangle (outer bounding box)
 * 2. Cutout rectangle on the right (removed)
 * 3. Crossbar rectangle in the middle (added back)
 *
 * Follows the Java SignalShow proportions.
 *
 * Parameters: amplitude (A₀), centerX (x₀), centerY (y₀), width, height, rotation
 */
export class EAperture2D extends FunctionTerm2D {
  /** Shader function identifier used by WebGLSignalAccumulator */
  static shaderType = 'eaperture';

  static getPickerParams(dimX, dimY) {
    // Keep the letter's proportions and a margin around its outer bars.
    const p = eApertureParameters();
    const scale = Math.min(1, (dimX - 2) / p.width, (dimY - 2) / p.height);
    return { ...p, width: Math.max(1, p.width * scale), height: Math.max(1, p.height * scale) };
  }

  constructor(params = {}) {
    super('e-aperture', eApertureParameters(params));
  }

  /**
   * Transform JS params to shader-ready params.
   */
  static getShaderParams(params) {
    return eApertureParameters(params, true);
  }

  /**
   * Get default parameters for this function type.
   */
  static getDefaultParams(dimX, dimY) {
    return {
      amplitude: 1.0,
      centerX: 0,
      centerY: 0,
      width: 30.0,
      height: 50.0,
      rotation: 0.0
    };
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
      ...centerParameters2D(),
      {
        name: 'width',
        displayName: 'Width',
        label: 'w',
        type: 'number',
        default: 30.0,
        min: 1,
        max: 1000,
        step: 1
      },
      {
        name: 'height',
        displayName: 'Height',
        label: 'h',
        type: 'number',
        default: 50.0,
        min: 1,
        max: 1000,
        step: 1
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
      }
    ];
  }

  generate(xIndices, yIndices, dimX = xIndices.length, dimY = 1) {
    const p = eApertureParameters(this.params), [c, s] = rotationDirection(p.rotation);
    const flat = coordinatesAreFlat(xIndices, yIndices, dimX, dimY);
    const result = new Float64Array(dimX * dimY);
    for (let i = 0; i < result.length; i++) {
      const dx = xIndices[flat ? i : i % dimX] - p.centerX;
      const dy = yIndices[flat ? i : Math.floor(i / dimX)] - p.centerY;
      result[i] = eApertureValue(dx*c + dy*s, -dx*s + dy*c, p);
    }
    return result;
  }

  /**
   * Get the analytical min/max range of this function.
   * E aperture is either 0 (outside) or amplitude (inside).
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude } = this.params;
    return amplitude >= 0
      ? { min: 0, max: amplitude }
      : { min: amplitude, max: 0 };
  }

  getEquation(variables = ['x', 'y']) {
    return eApertureEquation(this.params, variables);
  }

  getLatexEquation(variables = ['x', 'y'], { formatNumber } = {}) {
    return eApertureEquation(this.params, variables, true, formatNumber);
  }

  getDisplayName() {
    return 'E Aperture';
  }

  /**
   * Get metadata for interactive draggable handles.
   * E aperture uses rectangular handle positions with rotation support.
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
          label: 'Width',
          centerParams: ['centerX', 'centerY'],
          angleParam: 'rotation',
          orientation: 'width',
          position: (params, dimX) => (params.width ?? 30.0) / 2,
          computeParam: (dist) => Math.min(1000, Math.max(1, 2 * dist)),
        },
        {
          id: 'height',
          paramName: 'height',
          label: 'Height',
          centerParams: ['centerX', 'centerY'],
          angleParam: 'rotation',
          orientation: 'height',
          position: (params, dimX, dimY) => (params.height ?? 50.0) / 2,
          computeParam: (dist) => Math.min(1000, Math.max(1, 2 * dist)),
        },
      ],
      rotationHandles: [
        {
          id: 'rotation',
          paramName: 'rotation',
          label: 'Rotation',
          centerParams: ['centerX', 'centerY'],
          radiusParam: 'width',
          position: (params) => params.rotation ?? 0,
        },
      ],
    };
  }

  static isBipolar() {
    return true;
  }
}

/**
 * Gradient2D - Linear gradient aperture
 *
 * Creates a linear gradient that transitions from minAmplitude to maxAmplitude
 * across the signal space. The rotation parameter controls the gradient direction
 * (0 = left-to-right, pi/2 = bottom-to-top).
 *
 * Parameters:
 * - minAmplitude: Value at start of gradient
 * - maxAmplitude: Value at end of gradient
 * - centerX, centerY: Position of the gradient center (midpoint value)
 * - width: Distance over which gradient transitions
 * - rotation: Direction of gradient in radians
 */
export class Gradient2D extends FunctionTerm2D {
  /** Shader function identifier used by WebGLSignalAccumulator */
  static shaderType = 'gradient2d';

  constructor(params = {}) {
    super('gradient2d', gradient2DParameters(params));
  }

  /**
   * Transform JS params to shader-ready params.
   */
  static getShaderParams(params) {
    return { amplitude: 1, ...gradient2DParameters(params) };
  }

  /**
   * Get default parameters for this function type.
   */
  static getDefaultParams(dimX, dimY) {
    return {
      minAmplitude: 0.0,
      maxAmplitude: 1.0,
      centerX: 0,
      centerY: 0,
      width: Math.max(1, Math.min(1000, Math.max(dimX, dimY))),
      rotation: 0.0
    };
  }

  static getParameterMetadata() {
    return [
      {
        name: 'minAmplitude',
        displayName: 'Min Amplitude',
        label: 'A_{min}',
        type: 'number',
        default: 0.0,
        min: -1000,
        max: 1000,
        step: 0.1
      },
      {
        name: 'maxAmplitude',
        displayName: 'Max Amplitude',
        label: 'A_{max}',
        type: 'number',
        default: 1.0,
        min: -1000,
        max: 1000,
        step: 0.1
      },
      ...centerParameters2D(),
      {
        name: 'width',
        displayName: 'Width',
        label: 'w',
        type: 'number',
        default: 64.0,
        min: 1,
        max: 1000,
        step: 1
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
      }
    ];
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    // DANGEROUS ALTERNATIVE CODEPATH: retained Float64 model/reference API.
    // Live Signal2D and saved-signal regeneration use FS_GRADIENT_2D on the GPU.
    // Keep its ramp semantics in parity with that audited shader; no runtime fallback.
    const { minAmplitude, maxAmplitude, centerX, centerY, width, rotation } = this.params;
    const size = xIndices.length;
    const result = new Float64Array(size);

    const [cosR, sinR] = rotationDirection(rotation);

    for (let i = 0; i < size; i++) {
      // Translate to center
      const dx = xIndices[i] - centerX;
      const dy = yIndices[i] - centerY;

      // Project onto gradient direction
      const projectedDist = dx * cosR + dy * sinR;

      // Normalize to [0, 1] based on gradient width
      // t=0 at -width/2, t=1 at +width/2
      let t = projectedDist / width + 0.5;
      t = Math.max(0, Math.min(1, t));  // Clamp to [0, 1]

      // Interpolate between min and max
      // Convex weights avoid overflow in maxAmplitude-minAmplitude for finite
      // endpoints of opposite sign. GPU mix uses the same weighted form.
      result[i] = (1 - t) * minAmplitude + t * maxAmplitude;
    }

    return result;
  }

  /**
   * Get the analytical min/max range of this function.
   */
  getRange() {
    const { minAmplitude, maxAmplitude } = this.params;
    return {
      min: Math.min(minAmplitude, maxAmplitude),
      max: Math.max(minAmplitude, maxAmplitude)
    };
  }

  getEquation(variables = ['x', 'y'], options = {}) {
    return gradient2DEquation(this.params, variables);
  }

  getLatexEquation(variables = ['x', 'y'], options = {}) {
    return gradient2DEquation(this.params, variables, true, options.formatNumber);
  }

  getDisplayName() {
    return 'Gradient';
  }

  isAnalytic2D() {
    return true;
  }

  /**
   * Get handle metadata for draggable handles.
   * Gradient has:
   * - Center position handle (centerX, centerY)
   * - Rotation handle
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
          label: 'Width',
          centerParams: ['centerX', 'centerY'],
          angleParam: 'rotation',
          orientation: 'width',
          position: (params) => (params.width ?? 64) / 2,
          computeParam: (newDistance) => Math.max(1, 2 * newDistance),
        },
      ],
      rotationHandles: [
        {
          id: 'rotation',
          paramName: 'rotation',
          label: 'Rotation',
          centerParams: ['centerX', 'centerY'],
          radiusParam: 'width',
          position: (params) => params.rotation ?? 0,
        },
      ],
    };
  }

  static isBipolar() {
    return true;  // Gradient can span negative to positive
  }
}
