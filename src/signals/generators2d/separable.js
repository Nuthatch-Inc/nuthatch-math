import { FunctionTerm2D } from './base.js';
import { generateXIndices, generateYIndices } from './coordinateLayout2D.js';
import {
  THETA_STEP, getPolarRDimension, getPolarThetaDimension, polarCoordinates,
  generate2DRadiusIndices, generate2DThetaIndices, requiresPolarSampleGrid,
} from './polarSampleGrid.js';
import { sampleInterpolated1D } from '../sampleInterpolated1D.js';
import { fillSeparableAxis } from '../fillSeparableAxis.js';
import { ExpressionEvaluator } from '../ExpressionEvaluator.js';
import { MULTIPLY } from '../tokens.js';
import { exceedsChirpPhaseBudget } from '../generators/chirpParameters.js';
import { integerGridScale } from '../generators/chirpPhase.js';

// DANGEROUS ALTERNATIVE CODEPATH: only the retained Float64 model consumes
// these arrays. Share the editor's channel rules. Remove with the model API.
function axisPlacement(term, definition) {
  return term.isImaginary !== undefined ? term.isImaginary
    : term.type === definition?.type ? definition?.isImaginary : undefined;
}

function serializedAxis(term, definition) {
  if (!term?.toJSON) return definition;
  const data = term.toJSON();
  const placement = axisPlacement(term, definition);
  return placement === undefined ? data : { ...data, isImaginary: placement };
}

function complexAxis(term, indices, domain, definition) {
  const pair = ExpressionEvaluator.createZeroComplexSignal(indices.length);
  fillSeparableAxis(term, axisPlacement(term, definition), indices, true, pair.real, pair.imag, domain);
  return pair;
}

function cartesianDomain(term, zeroCentered) {
  return term.type === 'data' ? { zeroCentered } : 'cartesian';
}

/**
 * XYSeparable2D - Cartesian separable function f(x,y) = g(x) * h(y)
 *
 * Uses two 1D function terms, one for X and one for Y.
 * The result is the element-wise product of the two 1D functions.
 */
export class XYSeparable2D extends FunctionTerm2D {
  /**
   * @param {Object} params
   * @param {Object} params.xTerm - Serialized 1D term for X (horizontal) part
   * @param {Object} params.yTerm - Serialized 1D term for Y (vertical) part
   */
  constructor(params = {}) {
    super('xy-separable', {
      xTerm: params.xTerm ?? null,
      yTerm: params.yTerm ?? null
    });

    // Store actual term instances (will be set by the editor)
    this._xTermInstance = null;
    this._yTermInstance = null;
  }

  /**
   * Set the 1D term instances (called by the editor when loading/creating)
   * @param {FunctionTerm1D} xTerm
   * @param {FunctionTerm1D} yTerm
   */
  setTermInstances(xTerm, yTerm) {
    this._xTermInstance = xTerm;
    this._yTermInstance = yTerm;
  }

  static getParameterMetadata() {
    return [
      { name: 'xTerm', type: 'term1d', label: 'X (Horizontal)', default: null },
      { name: 'yTerm', type: 'term1d', label: 'Y (Vertical)', default: null }
    ];
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered, yAxisMode) {
    const size = dimX * dimY;
    const result = new Float64Array(size);

    // If no terms set, return zeros
    if (!this._xTermInstance || !this._yTermInstance) {
      return result;
    }

    // Generate 1D data for each axis
    const xAxisIndices = generateXIndices(dimX, zeroCentered);
    const yAxisIndices = generateYIndices(dimY, zeroCentered, yAxisMode);

    // Evaluate 1D functions
    const xData = this._xTermInstance.generate(Array.from(xAxisIndices), cartesianDomain(this._xTermInstance, zeroCentered));
    const yData = this._yTermInstance.generate(Array.from(yAxisIndices), cartesianDomain(this._yTermInstance, zeroCentered));

    // Compute separable product f(x,y) = g(x) * h(y)
    // Data is in raster order (row-major, top to bottom)
    let idx = 0;
    for (let row = 0; row < dimY; row++) {
      const yVal = yData[row];
      for (let col = 0; col < dimX; col++) {
        result[idx++] = xData[col] * yVal;
      }
    }

    return result;
  }

  generateComplex(xIndices, yIndices, dimX, dimY, zeroCentered, yAxisMode) {
    const output = ExpressionEvaluator.createZeroComplexSignal(dimX * dimY);
    if (!this._xTermInstance || !this._yTermInstance) return output;
    const x = complexAxis(this._xTermInstance, generateXIndices(dimX, zeroCentered),
      cartesianDomain(this._xTermInstance, zeroCentered), this.params.xTerm);
    const y = complexAxis(this._yTermInstance, generateYIndices(dimY, zeroCentered, yAxisMode),
      cartesianDomain(this._yTermInstance, zeroCentered), this.params.yTerm);
    for (let row = 0, i = 0; row < dimY; row++) {
      const br = y.real[row], bi = y.imag[row];
      for (let col = 0; col < dimX; col++, i++) {
        const ar = x.real[col], ai = x.imag[col];
        output.real[i] = ar * br - ai * bi;
        output.imag[i] = ar * bi + ai * br;
      }
    }
    return output;
  }

  getEquation(variables = ['x', 'y']) {
    const xEq = this._xTermInstance?.getEquation?.(['x']) ?? 'g(x)';
    const yEq = this._yTermInstance?.getEquation?.(['y']) ?? 'h(y)';
    return `(${xEq})(${yEq})`;
  }

  getLatexEquation(variables = ['x', 'y'], { formatNumber } = {}) {
    const xEq = this._xTermInstance?.getLatexEquation?.(['x'], { formatNumber }) ?? 'g(x)';
    const yEq = this._yTermInstance?.getLatexEquation?.(['y'], { formatNumber }) ?? 'h(y)';
    return `\\left(${xEq}\\right) \\cdot \\left(${yEq}\\right)`;
  }

  getDisplayName() {
    return 'X/Y Separable';
  }

  toJSON() {
    return {
      type: this.type,
      params: {
        xTerm: serializedAxis(this._xTermInstance, this.params.xTerm),
        yTerm: serializedAxis(this._yTermInstance, this.params.yTerm)
      }
    };
  }

  clone() {
    const cloned = new XYSeparable2D({
      xTerm: serializedAxis(this._xTermInstance, this.params.xTerm),
      yTerm: serializedAxis(this._yTermInstance, this.params.yTerm)
    });
    if (this._xTermInstance) {
      cloned._xTermInstance = this._xTermInstance.clone();
    }
    if (this._yTermInstance) {
      cloned._yTermInstance = this._yTermInstance.clone();
    }
    return cloned;
  }

  static isBipolar() {
    return true;
  }
}

// DANGEROUS ALTERNATIVE CODEPATH: the retained Signal2D model returns CPU
// Float64 arrays. Use its shared 1D sampler on the editor's regular tables.
// Like samplePolarFactor in shaders/separable.js, extend endpoints to their
// nearest sample (+180° uses +179.75°). Remove with the model API. The live
// editor and saved-file renderer stay on the GPU. See polarHelper.test.js.
function mapPolarSamples(values, start, coordinates, output, step) {
  for (let i = 0; i < coordinates.length; i++) {
    output[i] = sampleInterpolated1D(values, (coordinates[i] - start) / step, 'linear', 'nearest');
  }
  return output;
}

// The retained Float64 model has no asynchronous phase-table worker. Do not
// publish an unresolvable phase as a valid sample. The editor and saved renderer
// keep their certified worker and GPU paths, including the larger powers.
function checkPolarPrecision(term, indices) {
  if (!term.type?.endsWith('-chirp')) return;
  const { center, width, exponent } = term.params;
  let distance = 0;
  let exact = !!integerGridScale(center, width, exponent);
  for (const x of indices) {
    distance = Math.max(distance, Math.abs(x - center));
    exact &&= Number.isSafeInteger(x);
  }
  if (!exact && exceedsChirpPhaseBudget(distance, width, exponent)) {
    throw new RangeError('This polar chirp exceeds the model precision limit. Use Signal 2D for high-precision evaluation.');
  }
}

function polarFactor(term, coordinates, samples, step, complex, definition) {
  const indices = samples ?? coordinates;
  checkPolarPrecision(term, indices);
  if (!complex) {
    const values = term.generate(indices, 'image');
    return samples ? mapPolarSamples(values, samples[0], coordinates, coordinates, step) : values;
  }
  const pair = complexAxis(term, indices, 'image', definition);
  if (!samples) return pair;
  // Reuse the coordinate buffer only after interpolating the other channel.
  const imag = mapPolarSamples(pair.imag, samples[0], coordinates, new Float64Array(coordinates.length), step);
  const real = mapPolarSamples(pair.real, samples[0], coordinates, coordinates, step);
  return { real, imag };
}

/** Product g(r) h(θ) in degrees, using one origin for both factors. */
export class PolarSeparable2D extends FunctionTerm2D {
  /**
   * @param {Object} params
   * @param {Object} params.rTerm - Serialized 1D term for radial part
   * @param {Object} params.thetaTerm - Serialized 1D term for angular part
   */
  constructor(params = {}) {
    super('polar-separable', {
      rTerm: params.rTerm ?? null,
      thetaTerm: params.thetaTerm ?? null
    });

    this._rTermInstance = null;
    this._thetaTermInstance = null;
  }

  /**
   * Set the 1D term instances (called by the editor when loading/creating)
   * @param {FunctionTerm1D} rTerm
   * @param {FunctionTerm1D} thetaTerm
   */
  setTermInstances(rTerm, thetaTerm) {
    this._rTermInstance = rTerm;
    this._thetaTermInstance = thetaTerm;
  }

  static getParameterMetadata() {
    return [
      { name: 'rTerm', type: 'term1d', label: 'Radial (r)', default: null },
      { name: 'thetaTerm', type: 'term1d', label: 'Angular (θ)', default: null }
    ];
  }

  static generateAngleIndices(dimX, dimY, zeroCentered, yAxisMode = 'math') {
    return generate2DThetaIndices(dimX, dimY, zeroCentered, null, yAxisMode);
  }

  static generateRadiusIndices(dimX, dimY, zeroCentered, yAxisMode = 'math') {
    return generate2DRadiusIndices(dimX, dimY, zeroCentered, null, yAxisMode);
  }

  generate(xIndices, yIndices, dimX, dimY, zeroCentered, yAxisMode = 'math') {
    return this._product(xIndices, yIndices, dimX, dimY, zeroCentered, yAxisMode, false);
  }

  generateComplex(xIndices, yIndices, dimX, dimY, zeroCentered, yAxisMode = 'math') {
    return this._product(xIndices, yIndices, dimX, dimY, zeroCentered, yAxisMode, true);
  }

  _product(xIndices, yIndices, dimX, dimY, zeroCentered, yAxisMode, complex) {
    const size = dimX * dimY;
    const radial = this._rTermInstance, angular = this._thetaTermInstance;
    if (!radial || !angular) return complex ? ExpressionEvaluator.createZeroComplexSignal(size) : new Float64Array(size);

    const { radii, angles } = polarCoordinates(dimX, dimY, zeroCentered, yAxisMode, xIndices, yIndices);
    const sampled = requiresPolarSampleGrid(radial.constructor, angular.constructor);
    const rGrid = sampled ? getPolarRDimension(dimX, dimY, zeroCentered).indices : null;
    const thetaGrid = sampled ? getPolarThetaDimension(zeroCentered).indices : null;
    const r = polarFactor(radial, radii, rGrid, 1, complex, this.params.rTerm);
    const theta = polarFactor(angular, angles, thetaGrid, THETA_STEP, complex, this.params.thetaTerm);
    if (complex) {
      ExpressionEvaluator.applyComplexBinaryOperatorInto(r, theta, MULTIPLY, r);
      return r;
    }
    const result = new Float64Array(size);
    for (let i = 0; i < size; i++) result[i] = r[i] * theta[i];
    return result;
  }

  getEquation(variables = ['x', 'y']) {
    const rEq = this._rTermInstance?.getEquation?.(['r']) ?? 'g(r)';
    const thetaEq = this._thetaTermInstance?.getEquation?.(['θ']) ?? 'h(θ)';
    return `(${rEq})(${thetaEq})`;
  }

  getLatexEquation(variables = ['x', 'y'], { formatNumber } = {}) {
    const rEq = this._rTermInstance?.getLatexEquation?.(['r'], { formatNumber }) ?? 'g(r)';
    const thetaEq = this._thetaTermInstance?.getLatexEquation?.(['\\theta'], { formatNumber }) ?? 'h(\\theta)';
    return `\\left(${rEq}\\right) \\cdot \\left(${thetaEq}\\right)`;
  }

  getDisplayName() {
    return 'Polar Separable';
  }

  toJSON() {
    return {
      type: this.type,
      params: {
        rTerm: serializedAxis(this._rTermInstance, this.params.rTerm),
        thetaTerm: serializedAxis(this._thetaTermInstance, this.params.thetaTerm)
      }
    };
  }

  clone() {
    const cloned = new PolarSeparable2D({
      rTerm: serializedAxis(this._rTermInstance, this.params.rTerm),
      thetaTerm: serializedAxis(this._thetaTermInstance, this.params.thetaTerm)
    });
    if (this._rTermInstance) {
      cloned._rTermInstance = this._rTermInstance.clone();
    }
    if (this._thetaTermInstance) {
      cloned._thetaTermInstance = this._thetaTermInstance.clone();
    }
    return cloned;
  }

  static isBipolar() {
    return true;
  }
}
