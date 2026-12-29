import { poissonProcessParameters } from '../generators/poissonProcessParameters.js';
import { cauchyQuantile } from '../cauchyQuantile.js';
import { binomialNoiseParameters } from '../generators/binomialNoiseParameters.js';
import { binomialProbability, complexNoiseEquation, saltPepperEquation, uniformEndpoints } from '../noiseEquation.js';
import { locationScaleNoiseParameters, scaleNoiseParameters, saltPepperNoiseParameters, randomPhase2DParameters } from '../generators/locationScaleNoiseParameters.js';
import { fmt, fmtLatex, fmtCompactLatex } from '../equationFormatting.js';
/**
 * Noise 2D Function Terms
 *
 * 2D stochastic functions that generate random samples.
 *
 * ARCHITECTURE:
 * The existing seeded-sample path generates and caches base samples in JS;
 * the canonical GPU renderer applies parameter transforms. This preserves
 * the authored seed convention across editor, slices and regeneration.
 *
 * OPTIMIZATION (matching 1D pattern):
 * - Base samples (Z ~ N(0,1)) are cached by distribution, seed and shape
 * - Parameters (mean, std) just transform the cached samples
 * - This avoids expensive random generation on every parameter change
 *
 * The cached 2D noise array is uploaded to GPU texture for rendering,
 * and the shader applies linear transformation: result = amplitude * Z + mean
 */

import { FunctionTerm2D } from './base.js';
import { binomialSamples, createRandom } from '../random.js';
import { NoiseSampleCache } from '../NoiseSampleCache.js';

// Seeded Float64 bases and prepared Float32 channels share one memory budget.
const baseSamples2DCache = new NoiseSampleCache({
  maxBytes: 32 * 1024 * 1024,
  maxEntries: 20,
  sizeOf: entry => entry.samples?.byteLength ?? entry.real.byteLength + (entry.imag?.byteLength ?? 0),
});

/**
 * Borrow immutable upload/histogram channels. Callers must not mutate them.
 * The generator's existing methods remain the sole sample implementation and
 * return owned arrays; this cache prepares them once per distribution/shape.
 * Affine shader parameters are resolved by the caller, never cached here except
 * the generator's base-sample override (e.g. unit random-phase components).
 * Eviction releases cache ownership; a visible histogram may retain its pair.
 */
export function getNativeNoiseSamples(TermClass, parameters, dimX, dimY, complex) {
  if (!TermClass.baseSampleParameters) throw Error('Noise generator must declare baseSampleParameters');
  const term = new TermClass(parameters);
  const key = JSON.stringify(['prepared', term.type, dimX, dimY, complex,
    ...TermClass.baseSampleParameters.map(name => term.params[name])]);
  const cached = baseSamples2DCache.get(key);
  if (cached) return cached;
  const samples = complex ? term.getComplexBaseNoiseSamples(dimX, dimY)
    : { real: term.getBaseNoiseSamples(dimX, dimY), imag: null };
  const entry = { ...samples, seed: term.params.seed,
    secondarySeed: complex ? term.params.seed + 1 : undefined };
  baseSamples2DCache.set(key, entry);
  return entry;
}

function sampleKey(type, seed, dimX, dimY) {
  return `${type}:${seed}:${dimX}:${dimY}`;
}

/**
 * Get or create cached 2D base samples with min/max range
 * @param {string} type - Noise type identifier
 * @param {number} seed - Random seed
 * @param {number} dimX - Width
 * @param {number} dimY - Height
 * @param {function} generator - Function to generate base samples: (rng, length) => Float64Array
 * @returns {{samples: Float64Array, min: number, max: number}}
 */
function getCached2DBaseSamplesWithRange(type, seed, dimX, dimY, generator) {
  const key = sampleKey(type, seed, dimX, dimY);

  const cached = baseSamples2DCache.get(key);
  if (cached) return cached;

  const length = dimX * dimY;
  const rng = createRandom(seed);
  const samples = generator(rng, length);

  // Compute min/max during generation (O(N) but only once per seed/dimensions)
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < samples.length; i++) {
    if (samples[i] < min) min = samples[i];
    if (samples[i] > max) max = samples[i];
  }

  const entry = { samples, min, max, seed, dimX, dimY };
  baseSamples2DCache.set(key, entry);
  return entry;
}

/**
 * Gaussian Noise 2D
 *
 * Generates 2D array of N(μ, σ²) distributed random samples.
 * Each pixel is an independent Gaussian random variable.
 *
 * Parameters:
 * - mean (μ): Center of distribution
 * - stdDev (σ): Standard deviation (width of distribution)
 * - seed: Random seed for reproducibility
 */
export class GaussianNoise2D extends FunctionTerm2D {
  // Parameters that change base samples; other controls only transform them.
  static baseSampleParameters = Object.freeze(['seed']);

  /** Shader function identifier used by WebGLSignalAccumulator */
  static shaderType = 'gaussiannoise2d';

  constructor(params = {}) {
    super('gaussian-noise', locationScaleNoiseParameters(params, 'mean', 'stdDev'));
  }

  /**
   * Noise functions are stochastic - display dual plot (amplitude + histogram)
   * @returns {boolean}
   */
  static isNoise() {
    return true;
  }

  /**
   * Noise is not bipolar by default (distribution can be shifted)
   * @returns {boolean}
   */
  static isBipolar() {
    return false;
  }

  /**
   * Get parameter metadata for UI
   * @returns {Array<Object>}
   */
  static getParameterMetadata() {
    return [
      {
        name: 'mean',
        label: '\\mu',
        displayName: 'Mean',
        type: 'number',
        default: 0.0,
        min: -1000,
        max: 1000,
        step: 0.1,
        unit: '',
      },
      {
        name: 'stdDev',
        label: '\\sigma',
        displayName: 'Std Dev',
        type: 'number',
        default: 1.0,
        min: 0.01,
        max: 1000,
        step: 0.1,
        unit: '',
      },
      {
        name: 'seed',
        label: 'seed',
        displayName: 'Seed',
        type: 'integer',
        default: 1,
        min: 0,
        max: 999999,
        step: 1,
        unit: '',
      },
    ];
  }

  /**
   * Transform JS params to shader-ready params
   * For noise, the shader receives the base noise texture and applies linear transform
   */
  static getShaderParams(params, dimensions) {
    return locationScaleNoiseParameters(params, 'mean', 'stdDev');
  }

  /**
   * Get default parameters for this function type
   */
  static getDefaultParams(dimX, dimY) {
    return {
      mean: 0.0,
      stdDev: 1.0,
      seed: 1,
    };
  }

  /**
   * No draggable handles for noise (no spatial parameters)
   */
  static getHandleMetadata() {
    return {
      verticalLines: [],
      horizontalLines: [],
      rotationHandles: [],
      rotatedLines: [],
    };
  }

  getComplexRange(dimX = 256, dimY = 256) {
    // Independent component seeds can have different extrema on a finite grid.
    const real = this.getRange(dimX, dimY);
    const imag = new GaussianNoise2D({ ...this.params, seed: this.params.seed + 1 }).getRange(dimX, dimY);
    return { min: Math.min(real.min, imag.min), max: Math.max(real.max, imag.max) };
  }

  /**
   * Get the analytical min/max range of the transformed samples.
   * Uses cached raw sample range and applies linear transformation.
   * Formula: transformed = raw * stdDev + mean
   *
   * @param {number} [dimX=256] - Width
   * @param {number} [dimY=256] - Height
   * @returns {{min: number, max: number}}
   */

  getRange(dimX = 256, dimY = 256) {
    const { mean, stdDev, seed } = this.params;

    // Get cached base samples with range (or generate if not cached)
    const cached = getCached2DBaseSamplesWithRange('gaussian', seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) {
        samples[i] = rng.nextGaussian();
      }
      return samples;
    });

    // Transform: scaled = raw * stdDev + mean
    // For stdDev >= 0: min = rawMin * stdDev + mean, max = rawMax * stdDev + mean
    const scaledA = cached.min * stdDev + mean;
    const scaledB = cached.max * stdDev + mean;
    return { min: Math.min(scaledA, scaledB), max: Math.max(scaledA, scaledB) };
  }

  /**
   * Generate Gaussian noise values for 2D grid (CPU fallback)
   * Returns the full 2D noise array with transformation applied.
   *
   * @param {Float64Array} xIndices - X coordinates (ignored, noise is position-independent)
   * @param {Float64Array} yIndices - Y coordinates (ignored)
   * @param {number} dimX - Width
   * @param {number} dimY - Height
   * @param {boolean} zeroCentered - Whether coordinates are centered (ignored for noise)
   * @returns {Float64Array} - 2D noise values (row-major order)
   */
  generate(xIndices, yIndices, dimX, dimY, zeroCentered) {
    const { mean, stdDev, seed } = this.params;
    const length = dimX * dimY;

    // Get cached base samples Z ~ N(0,1)
    const cached = getCached2DBaseSamplesWithRange('gaussian', seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) {
        samples[i] = rng.nextGaussian();
      }
      return samples;
    });

    // Apply transformation: result = stdDev * Z + mean
    const result = new Float64Array(length);
    const baseZ = cached.samples;
    for (let i = 0; i < length; i++) {
      result[i] = baseZ[i] * stdDev + mean;
    }

    return result;
  }

  /**
   * Get base noise samples (Z ~ N(0,1)) for GPU texture upload.
   * The shader will apply the linear transformation.
   * Returns Float32Array for WebGL compatibility.
   *
   * @param {number} dimX - Width
   * @param {number} dimY - Height
   * @returns {Float32Array} - Base noise samples for GPU upload
   */
  getBaseNoiseSamples(dimX, dimY) {
    const { seed } = this.params;
    const cached = getCached2DBaseSamplesWithRange('gaussian', seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) {
        samples[i] = rng.nextGaussian();
      }
      return samples;
    });

    // Convert to Float32Array for WebGL texture upload
    return new Float32Array(cached.samples);
  }

  /**
   * Get independent complex base noise samples for two-pass GPU rendering.
   * Real channel uses seed, imaginary channel uses seed+1.
   * Shader applies same linear transform to both: mean + stdDev * baseSample
   */
  getComplexBaseNoiseSamples(dimX, dimY) {
    const { seed } = this.params;
    const gen = (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) samples[i] = rng.nextGaussian();
      return samples;
    };
    const cachedReal = getCached2DBaseSamplesWithRange('gaussian', seed, dimX, dimY, gen);
    const cachedImag = getCached2DBaseSamplesWithRange('gaussian', seed + 1, dimX, dimY, gen);
    return { real: new Float32Array(cachedReal.samples), imag: new Float32Array(cachedImag.samples) };
  }

  /**
   * Extract a 1D slice from the noise array.
   * Used for cross-section display with DirectNoisePlot2.
   *
   * @param {number} dimX - Width
   * @param {number} dimY - Height
   * @param {'horizontal'|'vertical'} direction - Slice direction
   * @param {number} position - Slice position (row index for horizontal, column index for vertical)
   * @returns {Float64Array} - 1D slice of noise values
   */
  extractSlice(dimX, dimY, direction, position) {
    const { mean, stdDev, seed } = this.params;

    // Get cached base samples
    const cached = getCached2DBaseSamplesWithRange('gaussian', seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) {
        samples[i] = rng.nextGaussian();
      }
      return samples;
    });

    const baseZ = cached.samples;

    if (direction === 'horizontal') {
      // Extract row at given Y position
      const row = Math.max(0, Math.min(dimY - 1, Math.round(position)));
      const slice = new Float64Array(dimX);
      const rowStart = row * dimX;
      for (let x = 0; x < dimX; x++) {
        slice[x] = baseZ[rowStart + x] * stdDev + mean;
      }
      return slice;
    } else {
      // Extract column at given X position
      const col = Math.max(0, Math.min(dimX - 1, Math.round(position)));
      const slice = new Float64Array(dimY);
      for (let y = 0; y < dimY; y++) {
        slice[y] = baseZ[y * dimX + col] * stdDev + mean;
      }
      return slice;
    }
  }

  getEquation(variables = ['x'], { complex = false } = {}) {
    if (complex) return complexNoiseEquation(this.type, this.getEquation(variables), false);
    const { mean, stdDev } = this.params;
    if (mean === 0 && stdDev === 1) {
      return 'N(0, 1)';
    }
    return `N(${mean}, ${stdDev}²)`;
  }

  getLatexEquation(variables = ['x'], { complex = false, formatNumber = fmtCompactLatex } = {}) {
    if (complex) return complexNoiseEquation(this.type, this.getLatexEquation(variables, { formatNumber }), true);
    const { mean, stdDev } = this.params;
    if (mean === 0 && stdDev === 1) {
      return '\\mathcal{N}(0, 1)';
    }
    return `\\mathcal{N}(${formatNumber(mean)}, ${formatNumber(stdDev)}^2)`;
  }
}

/**
 * Uniform Noise 2D
 *
 * Generates 2D array of uniform random samples in [center - width, center + width].
 * Base samples are U(-1, 1), shader applies: center + base * width.
 */
export class UniformNoise2D extends FunctionTerm2D {
  // Parameters that change base samples; other controls only transform them.
  static baseSampleParameters = Object.freeze(['seed']);

  static shaderType = 'uniformnoise2d';

  constructor(params = {}) {
    super('uniform-noise', locationScaleNoiseParameters(params));
  }

  static isNoise() { return true; }
  static isBipolar() { return false; }

  static getParameterMetadata() {
    return [
      { name: 'center', label: '\\mu', displayName: 'Mean', type: 'number', default: 0.0, min: -1000, max: 1000, step: 0.1, unit: '' },
      { name: 'width', label: 'h', displayName: 'Half-Width', type: 'number', default: 1.0, min: 0.0, max: 1000, step: 0.1, unit: '' },
      { name: 'seed', label: 'seed', displayName: 'Seed', type: 'integer', default: 1, min: 0, max: 999999, step: 1, unit: '' },
    ];
  }

  static getShaderParams(params) {
    const { center, width, seed } = locationScaleNoiseParameters(params);
    return { mean: center, stdDev: width, seed };
  }

  static getDefaultParams() { return { center: 0.0, width: 1.0, seed: 1 }; }

  static getHandleMetadata() {
    return { verticalLines: [], horizontalLines: [], rotationHandles: [], rotatedLines: [] };
  }

  getRange() {
    const { center, width } = this.params;
    return { min: center - width, max: center + width };
  }

  generate(xIndices, yIndices, dimX, dimY) {
    const { center, width, seed } = this.params;
    const cached = getCached2DBaseSamplesWithRange('uniform', seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) samples[i] = rng.nextRange(-1, 1);
      return samples;
    });
    const result = new Float64Array(dimX * dimY);
    for (let i = 0; i < result.length; i++) result[i] = cached.samples[i] * width + center;
    return result;
  }

  getBaseNoiseSamples(dimX, dimY) {
    const cached = getCached2DBaseSamplesWithRange('uniform', this.params.seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) samples[i] = rng.nextRange(-1, 1);
      return samples;
    });
    return new Float32Array(cached.samples);
  }

  getComplexBaseNoiseSamples(dimX, dimY) {
    const { seed } = this.params;
    const gen = (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) samples[i] = rng.nextRange(-1, 1);
      return samples;
    };
    const cachedReal = getCached2DBaseSamplesWithRange('uniform', seed, dimX, dimY, gen);
    const cachedImag = getCached2DBaseSamplesWithRange('uniform', seed + 1, dimX, dimY, gen);
    return { real: new Float32Array(cachedReal.samples), imag: new Float32Array(cachedImag.samples) };
  }

  extractSlice(dimX, dimY, direction, position) {
    const { center, width, seed } = this.params;
    const cached = getCached2DBaseSamplesWithRange('uniform', seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) samples[i] = rng.nextRange(-1, 1);
      return samples;
    });
    const base = cached.samples;
    if (direction === 'horizontal') {
      const row = Math.max(0, Math.min(dimY - 1, Math.round(position)));
      const slice = new Float64Array(dimX);
      const start = row * dimX;
      for (let x = 0; x < dimX; x++) slice[x] = base[start + x] * width + center;
      return slice;
    }
    const col = Math.max(0, Math.min(dimX - 1, Math.round(position)));
    const slice = new Float64Array(dimY);
    for (let y = 0; y < dimY; y++) slice[y] = base[y * dimX + col] * width + center;
    return slice;
  }

  getEquation(variables = ['x'], { complex = false } = {}) {
    if (complex) return complexNoiseEquation(this.type, this.getEquation(variables), false);
    return `U(${uniformEndpoints(this.params)})`;
  }

  getLatexEquation(variables = ['x'], { complex = false, formatNumber = fmtLatex } = {}) {
    if (complex) return complexNoiseEquation(this.type, this.getLatexEquation(variables, { formatNumber }), true);
    return `\\mathcal{U}(${uniformEndpoints(this.params, formatNumber)})`;
  }
}

function countDistribution({ center, trials }) {
  return trials === undefined ? `poisson:${center}` : `binomial:${trials}:${center}`;
}

// A completed worker field enters the same bounded cache as a synchronous
// request. No separate copy of the counts is held by the editor or worker.
export function countFieldKey(params, dimX, dimY) {
  return sampleKey(countDistribution(params), params.seed, dimX, dimY);
}

export function hasCountField(key) {
  return !!baseSamples2DCache.get(key);
}

export function acceptCountField({ params, width, height }, field) {
  if (field?.dimX !== width || field.dimY !== height || field.seed !== params.seed
      || !(field.samples instanceof Float64Array) || field.samples.length !== width * height
      || !Number.isFinite(field.min) || !Number.isFinite(field.max) || field.max < field.min) {
    throw new Error('Invalid noise samples.');
  }
  baseSamples2DCache.set(countFieldKey(params, width, height), field);
}

// Discrete detector counts go to slices and exports unchanged. The GPU
// receives its own Float32 copy of the same seeded field.
class CountNoise2D extends FunctionTerm2D {
  static isNoise() { return true; }
  static isBipolar() { return false; }
  static isDiscrete() { return true; }

  getCountField(dimX, dimY) {
    const { seed, center, trials } = this.params;
    return getCached2DBaseSamplesWithRange(countDistribution(this.params), seed, dimX, dimY, (rng, length) => {
      if (trials !== undefined) return binomialSamples(rng, length, this.params, baseSamples2DCache);
      const samples = new Float64Array(length);
      if (center > 0) {
        for (let i = 0; i < length; i++) samples[i] = rng.nextPoisson(center);
      }
      return samples;
    });
  }

  static getHandleMetadata() {
    return { verticalLines: [], horizontalLines: [], rotationHandles: [], rotatedLines: [] };
  }

  generate(xIndices, yIndices, dimX, dimY) {
    return this.getCountField(dimX, dimY).samples.slice();
  }

  getBaseNoiseSamples(dimX, dimY) {
    return new Float32Array(this.getCountField(dimX, dimY).samples);
  }

  extractSlice(dimX, dimY, direction, position) {
    const { samples } = this.getCountField(dimX, dimY);
    if (direction === 'horizontal') {
      const row = Math.max(0, Math.min(dimY - 1, Math.round(position)));
      const slice = new Float64Array(dimX);
      const start = row * dimX;
      for (let x = 0; x < dimX; x++) slice[x] = samples[start + x];
      return slice;
    }
    const col = Math.max(0, Math.min(dimX - 1, Math.round(position)));
    const slice = new Float64Array(dimY);
    for (let y = 0; y < dimY; y++) slice[y] = samples[y * dimX + col];
    return slice;
  }
}

/**
 * Poisson Noise 2D
 *
 * Generates 2D array of Poisson-distributed random samples.
 * Base samples are raw Poisson(λ) values; shader passes through (identity transform).
 */
export class PoissonNoise2D extends CountNoise2D {
  // Parameters that change base samples; other controls only transform them.
  static baseSampleParameters = Object.freeze(['seed', 'center']);

  static shaderType = 'poissonnoise2d';

  constructor(params = {}) {
    super('poisson-noise', scaleNoiseParameters(params));
  }

  static getParameterMetadata() {
    return [
      { name: 'center', label: '\\lambda', displayName: 'Mean (λ)', type: 'number', default: 1.0, min: 0.0, max: 1000, step: 1.0, unit: '' },
      { name: 'seed', label: 'seed', displayName: 'Seed', type: 'integer', default: 1, min: 0, max: 999999, step: 1, unit: '' },
    ];
  }

  static getShaderParams(params) {
    const { seed } = scaleNoiseParameters(params);
    return { mean: 0, stdDev: 1, seed };
  }

  static getDefaultParams() { return { center: 1.0, seed: 1 }; }

  getRange(dimX = 256, dimY = 256) {
    const { min, max } = this.getCountField(dimX, dimY);
    return { min, max };
  }

  getEquation() { return `Pois(${this.params.center})`; }
  getLatexEquation(variables, { formatNumber = fmtCompactLatex } = {}) { return `\\text{Pois}(${formatNumber(this.params.center)})`; }
}

/**
 * Rayleigh Noise 2D
 *
 * Generates 2D array of Rayleigh-distributed random samples.
 * Base samples use inverse CDF: sqrt(-2*ln(1-u)); shader applies: σ * base.
 */
export class RayleighNoise2D extends FunctionTerm2D {
  // Parameters that change base samples; other controls only transform them.
  static baseSampleParameters = Object.freeze(['seed']);

  static shaderType = 'rayleighnoise2d';

  constructor(params = {}) {
    super('rayleigh-noise', scaleNoiseParameters(params));
  }

  static isNoise() { return true; }
  static isBipolar() { return false; }

  static getParameterMetadata() {
    return [
      { name: 'center', label: '\\sigma', displayName: 'Sigma', type: 'number', default: 1.0, min: 0.0, max: 1000, step: 0.1, unit: '' },
      { name: 'seed', label: 'seed', displayName: 'Seed', type: 'integer', default: 1, min: 0, max: 999999, step: 1, unit: '' },
    ];
  }

  static getShaderParams(params) {
    const { center, seed } = scaleNoiseParameters(params);
    return { mean: 0, stdDev: center, seed };
  }

  static getDefaultParams() { return { center: 1.0, seed: 1 }; }

  static getHandleMetadata() {
    return { verticalLines: [], horizontalLines: [], rotationHandles: [], rotatedLines: [] };
  }

  getComplexRange(dimX = 256, dimY = 256) {
    // Magnitude is nonnegative; its real/imaginary projections are signed.
    const { max } = this.getRange(dimX, dimY);
    return { min: -max, max };
  }

  getRange(dimX = 256, dimY = 256) {
    const { center, seed } = this.params;
    const sigma = center;
    const cached = getCached2DBaseSamplesWithRange('rayleigh', seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) {
        const u = rng.next();
        samples[i] = Math.sqrt(-2 * Math.log1p(-u));
      }
      return samples;
    });
    return { min: sigma * cached.min, max: sigma * cached.max };
  }

  generate(xIndices, yIndices, dimX, dimY) {
    const { center, seed } = this.params;
    const sigma = center;
    const cached = getCached2DBaseSamplesWithRange('rayleigh', seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) {
        const u = rng.next();
        samples[i] = Math.sqrt(-2 * Math.log1p(-u));
      }
      return samples;
    });
    const result = new Float64Array(dimX * dimY);
    for (let i = 0; i < result.length; i++) result[i] = cached.samples[i] * sigma;
    return result;
  }

  getBaseNoiseSamples(dimX, dimY) {
    const cached = getCached2DBaseSamplesWithRange('rayleigh', this.params.seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) {
        const u = rng.next();
        samples[i] = Math.sqrt(-2 * Math.log1p(-u));
      }
      return samples;
    });
    return new Float32Array(cached.samples);
  }

  /**
   * Complex Rayleigh noise: Rayleigh-distributed magnitude × uniform phase phasor.
   * Base samples are pre-multiplied so shader applies: sigma * baseSample.
   * Real base = unitMag * cos(phase), Imag base = unitMag * sin(phase)
   */
  getComplexBaseNoiseSamples(dimX, dimY) {
    const { seed } = this.params;
    const len = dimX * dimY;
    const cachedMag = getCached2DBaseSamplesWithRange('rayleigh', seed, dimX, dimY, (rng, n) => {
      const samples = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const u = rng.next();
        samples[i] = Math.sqrt(-2 * Math.log1p(-u));
      }
      return samples;
    });
    const cachedPhase = getCached2DBaseSamplesWithRange('rayleigh-phase', seed + 1, dimX, dimY, (rng, n) => {
      const samples = new Float64Array(n);
      for (let i = 0; i < n; i++) samples[i] = (rng.next() * 2 * Math.PI) - Math.PI;
      return samples;
    });
    const real = new Float32Array(len);
    const imag = new Float32Array(len);
    const mag = cachedMag.samples;
    const phase = cachedPhase.samples;
    for (let i = 0; i < len; i++) {
      real[i] = mag[i] * Math.cos(phase[i]);
      imag[i] = mag[i] * Math.sin(phase[i]);
    }
    return { real, imag };
  }

  extractSlice(dimX, dimY, direction, position) {
    const { center, seed } = this.params;
    const sigma = center;
    const cached = getCached2DBaseSamplesWithRange('rayleigh', seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) {
        const u = rng.next();
        samples[i] = Math.sqrt(-2 * Math.log1p(-u));
      }
      return samples;
    });
    const base = cached.samples;
    if (direction === 'horizontal') {
      const row = Math.max(0, Math.min(dimY - 1, Math.round(position)));
      const slice = new Float64Array(dimX);
      const start = row * dimX;
      for (let x = 0; x < dimX; x++) slice[x] = base[start + x] * sigma;
      return slice;
    }
    const col = Math.max(0, Math.min(dimX - 1, Math.round(position)));
    const slice = new Float64Array(dimY);
    for (let y = 0; y < dimY; y++) slice[y] = base[y * dimX + col] * sigma;
    return slice;
  }

  getEquation(variables = ['x'], { complex = false } = {}) {
    if (complex) return complexNoiseEquation(this.type, this.getEquation(variables), false);
    return `Rayleigh(${this.params.center})`;
  }
  getLatexEquation(variables = ['x'], { complex = false, formatNumber = fmtCompactLatex } = {}) {
    if (complex) return complexNoiseEquation(this.type, this.getLatexEquation(variables, { formatNumber }), true);
    return `\\text{Rayleigh}(${formatNumber(this.params.center)})`;
  }
}

/**
 * Lorentz (Cauchy) Noise 2D
 *
 * Generates 2D array of Cauchy-distributed random samples.
 * Base samples use inverse CDF: tan(π(u - 0.5)); shader applies: center + γ * base.
 */
export class LorentzNoise2D extends FunctionTerm2D {
  // Parameters that change base samples; other controls only transform them.
  static baseSampleParameters = Object.freeze(['seed']);

  static shaderType = 'lorentznoise2d';

  constructor(params = {}) {
    super('lorentz-noise', locationScaleNoiseParameters(params));
  }

  static isNoise() { return true; }
  static isBipolar() { return false; }

  static getParameterMetadata() {
    return [
      { name: 'center', label: 'x_0', displayName: 'Center', type: 'number', default: 0.0, min: -1000, max: 1000, step: 0.1, unit: '' },
      { name: 'width', label: '\\gamma', displayName: 'Scale (γ)', type: 'number', default: 1.0, min: 0.0, max: 1000, step: 0.1, unit: '' },
      { name: 'seed', label: 'seed', displayName: 'Seed', type: 'integer', default: 1, min: 0, max: 999999, step: 1, unit: '' },
    ];
  }

  static getShaderParams(params) {
    const { center, width, seed } = locationScaleNoiseParameters(params);
    return { mean: center, stdDev: width, seed };
  }

  static getDefaultParams() { return { center: 0.0, width: 1.0, seed: 1 }; }

  static getHandleMetadata() {
    return { verticalLines: [], horizontalLines: [], rotationHandles: [], rotatedLines: [] };
  }

  getRange(dimX = 256, dimY = 256) {
    const { center, width } = this.params;
    const gamma = width;
    // Cauchy distribution has infinite variance — raw sample min/max would be
    // dominated by extreme outliers, compressing the colormap to uselessness.
    // Use analytical percentile bounds: P(|X - x₀| < kγ) = 2·arctan(k)/π
    // k = tan(π·0.495) ≈ 63.66 gives 99th percentile coverage
    const k = Math.tan(Math.PI * 0.495); // ~63.66
    return { min: center - k * gamma, max: center + k * gamma };
  }

  generate(xIndices, yIndices, dimX, dimY) {
    const { center, width, seed } = this.params;
    const gamma = width;
    const cached = getCached2DBaseSamplesWithRange('lorentz', seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) {
        const u = rng.next();
        samples[i] = cauchyQuantile(u);
      }
      return samples;
    });
    const result = new Float64Array(dimX * dimY);
    for (let i = 0; i < result.length; i++) result[i] = cached.samples[i] * gamma + center;
    return result;
  }

  getBaseNoiseSamples(dimX, dimY) {
    const cached = getCached2DBaseSamplesWithRange('lorentz', this.params.seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) {
        const u = rng.next();
        samples[i] = cauchyQuantile(u);
      }
      return samples;
    });
    return new Float32Array(cached.samples);
  }

  getComplexBaseNoiseSamples(dimX, dimY) {
    const { seed } = this.params;
    const gen = (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) {
        const u = rng.next();
        samples[i] = cauchyQuantile(u);
      }
      return samples;
    };
    const cachedReal = getCached2DBaseSamplesWithRange('lorentz', seed, dimX, dimY, gen);
    const cachedImag = getCached2DBaseSamplesWithRange('lorentz', seed + 1, dimX, dimY, gen);
    return { real: new Float32Array(cachedReal.samples), imag: new Float32Array(cachedImag.samples) };
  }

  extractSlice(dimX, dimY, direction, position) {
    const { center, width, seed } = this.params;
    const gamma = width;
    const cached = getCached2DBaseSamplesWithRange('lorentz', seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) {
        const u = rng.next();
        samples[i] = cauchyQuantile(u);
      }
      return samples;
    });
    const base = cached.samples;
    if (direction === 'horizontal') {
      const row = Math.max(0, Math.min(dimY - 1, Math.round(position)));
      const slice = new Float64Array(dimX);
      const start = row * dimX;
      for (let x = 0; x < dimX; x++) slice[x] = base[start + x] * gamma + center;
      return slice;
    }
    const col = Math.max(0, Math.min(dimX - 1, Math.round(position)));
    const slice = new Float64Array(dimY);
    for (let y = 0; y < dimY; y++) slice[y] = base[y * dimX + col] * gamma + center;
    return slice;
  }

  getEquation(variables = ['x'], { complex = false } = {}) {
    if (complex) return complexNoiseEquation(this.type, this.getEquation(variables), false);
    return `Cauchy(${this.params.center}, ${this.params.width})`;
  }
  getLatexEquation(variables = ['x'], { complex = false, formatNumber = fmtCompactLatex } = {}) {
    if (complex) return complexNoiseEquation(this.type, this.getLatexEquation(variables, { formatNumber }), true);
    return `\\text{Cauchy}(${formatNumber(this.params.center)}, ${formatNumber(this.params.width)})`;
  }
}

/**
 * Exponential Noise 2D
 *
 * Generates 2D array of exponentially distributed random samples.
 * Base samples use inverse CDF: -ln(1-u); shader applies: β * base.
 */
export class ExponentialNoise2D extends FunctionTerm2D {
  // Parameters that change base samples; other controls only transform them.
  static baseSampleParameters = Object.freeze(['seed']);

  static shaderType = 'exponentialnoise2d';

  constructor(params = {}) {
    super('exponential-noise', scaleNoiseParameters(params));
  }

  static isNoise() { return true; }
  static isBipolar() { return false; }

  static getParameterMetadata() {
    return [
      { name: 'center', label: '\\beta', displayName: 'Mean', type: 'number', default: 1.0, min: 0.0, max: 1000, step: 0.1, unit: '' },
      { name: 'seed', label: 'seed', displayName: 'Seed', type: 'integer', default: 1, min: 0, max: 999999, step: 1, unit: '' },
    ];
  }

  static getShaderParams(params) {
    const { center, seed } = scaleNoiseParameters(params);
    return { mean: 0, stdDev: center, seed };
  }

  static getDefaultParams() { return { center: 1.0, seed: 1 }; }

  static getHandleMetadata() {
    return { verticalLines: [], horizontalLines: [], rotationHandles: [], rotatedLines: [] };
  }

  getRange(dimX = 256, dimY = 256) {
    const { center, seed } = this.params;
    const beta = center;
    const cached = getCached2DBaseSamplesWithRange('exponential', seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) {
        const u = rng.next();
        samples[i] = -Math.log1p(-u);
      }
      return samples;
    });
    return { min: beta * cached.min, max: beta * cached.max };
  }

  generate(xIndices, yIndices, dimX, dimY) {
    const { center, seed } = this.params;
    const beta = center;
    const cached = getCached2DBaseSamplesWithRange('exponential', seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) {
        const u = rng.next();
        samples[i] = -Math.log1p(-u);
      }
      return samples;
    });
    const result = new Float64Array(dimX * dimY);
    for (let i = 0; i < result.length; i++) result[i] = cached.samples[i] * beta;
    return result;
  }

  getBaseNoiseSamples(dimX, dimY) {
    const cached = getCached2DBaseSamplesWithRange('exponential', this.params.seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) {
        const u = rng.next();
        samples[i] = -Math.log1p(-u);
      }
      return samples;
    });
    return new Float32Array(cached.samples);
  }

  extractSlice(dimX, dimY, direction, position) {
    const { center, seed } = this.params;
    const beta = center;
    const cached = getCached2DBaseSamplesWithRange('exponential', seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) {
        const u = rng.next();
        samples[i] = -Math.log1p(-u);
      }
      return samples;
    });
    const base = cached.samples;
    if (direction === 'horizontal') {
      const row = Math.max(0, Math.min(dimY - 1, Math.round(position)));
      const slice = new Float64Array(dimX);
      const start = row * dimX;
      for (let x = 0; x < dimX; x++) slice[x] = base[start + x] * beta;
      return slice;
    }
    const col = Math.max(0, Math.min(dimX - 1, Math.round(position)));
    const slice = new Float64Array(dimY);
    for (let y = 0; y < dimY; y++) slice[y] = base[y * dimX + col] * beta;
    return slice;
  }

  getEquation() { return `Exp(scale=${this.params.center})`; }
  getLatexEquation(variables, { formatNumber = fmtCompactLatex } = {}) { return `\\text{Exp}(\\text{scale}=${formatNumber(this.params.center)})`; }
}

/**
 * Salt and Pepper Noise 2D
 *
 * Generates sparse impulse noise with salt (+1) and pepper (-1) values.
 * Base samples are {-1, 0, 1} based on fraction; shader applies: center + base * width.
 */
export class SaltAndPepperNoise2D extends FunctionTerm2D {
  // Parameters that change base samples; other controls only transform them.
  static baseSampleParameters = Object.freeze(['seed', 'fraction']);

  static shaderType = 'saltpeppernoise2d';

  constructor(params = {}) {
    super('salt-and-pepper-noise', saltPepperNoiseParameters(params));
  }

  static isNoise() { return true; }
  static isBipolar() { return false; }

  static getParameterMetadata() {
    return [
      { name: 'center', label: 'x_0', displayName: 'Center', type: 'number', default: 0, min: -1000, max: 1000, step: 0.1, unit: '' },
      { name: 'width', label: 'A', displayName: 'Amplitude', type: 'number', default: 1, min: 0, max: 1000, step: 0.1, unit: '' },
      { name: 'fraction', label: 'f', displayName: 'Fraction', type: 'number', default: 0.05, min: 0, max: 1, step: 0.01, unit: '' },
      { name: 'seed', label: 'seed', displayName: 'Seed', type: 'integer', default: 1, min: 0, max: 999999, step: 1, unit: '' },
    ];
  }

  static getShaderParams(params) {
    const { center, width, seed } = saltPepperNoiseParameters(params);
    return { mean: center, stdDev: width, seed };
  }

  static getDefaultParams() { return { center: 0, width: 1, fraction: 0.05, seed: 1 }; }

  static getHandleMetadata() {
    return { verticalLines: [], horizontalLines: [], rotationHandles: [], rotatedLines: [] };
  }

  getRange() {
    const { center, width } = this.params;
    return { min: center - width, max: center + width };
  }

  generate(xIndices, yIndices, dimX, dimY) {
    const { center, width, fraction, seed } = this.params;
    const f = fraction;
    const cached = getCached2DBaseSamplesWithRange(`saltpepper:${f}`, seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) {
        const r = rng.next();
        if (r < f / 2) samples[i] = 1;
        else if (r < f) samples[i] = -1;
        else samples[i] = 0;
      }
      return samples;
    });
    const result = new Float64Array(dimX * dimY);
    for (let i = 0; i < result.length; i++) result[i] = cached.samples[i] * width + center;
    return result;
  }

  getBaseNoiseSamples(dimX, dimY) {
    const { fraction, seed } = this.params;
    const f = fraction;
    const cached = getCached2DBaseSamplesWithRange(`saltpepper:${f}`, seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) {
        const r = rng.next();
        if (r < f / 2) samples[i] = 1;
        else if (r < f) samples[i] = -1;
        else samples[i] = 0;
      }
      return samples;
    });
    return new Float32Array(cached.samples);
  }

  extractSlice(dimX, dimY, direction, position) {
    const { center, width, fraction, seed } = this.params;
    const f = fraction;
    const cached = getCached2DBaseSamplesWithRange(`saltpepper:${f}`, seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) {
        const r = rng.next();
        if (r < f / 2) samples[i] = 1;
        else if (r < f) samples[i] = -1;
        else samples[i] = 0;
      }
      return samples;
    });
    const base = cached.samples;
    if (direction === 'horizontal') {
      const row = Math.max(0, Math.min(dimY - 1, Math.round(position)));
      const slice = new Float64Array(dimX);
      const start = row * dimX;
      for (let x = 0; x < dimX; x++) slice[x] = base[start + x] * width + center;
      return slice;
    }
    const col = Math.max(0, Math.min(dimX - 1, Math.round(position)));
    const slice = new Float64Array(dimY);
    for (let y = 0; y < dimY; y++) slice[y] = base[y * dimX + col] * width + center;
    return slice;
  }

  getEquation() { return saltPepperEquation(this.params); }

  getLatexEquation(variables, { formatNumber } = {}) { return saltPepperEquation(this.params, true, formatNumber); }
}

/**
 * Binomial Noise 2D
 *
 * Generates 2D array of binomial-distributed random samples.
 * Base samples are raw B(n, p) counts; shader passes through (identity transform).
 */
export class BinomialNoise2D extends CountNoise2D {
  // Parameters that change base samples; other controls only transform them.
  static baseSampleParameters = Object.freeze(['seed', 'center', 'trials']);

  static shaderType = 'binomialnoise2d';

  constructor(params = {}) {
    super('binomial-noise', binomialNoiseParameters(params));
  }

  static getParameterMetadata() {
    return [
      { name: 'center', label: '\\mu', displayName: 'Mean', type: 'number', default: 0.5, min: 0, max: 1000, step: 0.1, unit: '' },
      { name: 'trials', label: 'n', displayName: 'Trials', type: 'integer', default: 1, min: 1, max: 1000, step: 1, unit: '' },
      { name: 'seed', label: 'seed', displayName: 'Seed', type: 'integer', default: 1, min: 0, max: 999999, step: 1, unit: '' },
    ];
  }

  static getShaderParams(params) {
    const { seed } = binomialNoiseParameters(params);
    return { mean: 0, stdDev: 1, seed };
  }

  static getDefaultParams() { return { center: 0.5, trials: 1, seed: 1 }; }

  getRange() {
    const n = this.params.trials;
    return { min: 0, max: n };
  }

  getEquation() {
    return `B(${this.params.trials}, ${binomialProbability(this.params)})`;
  }

  getLatexEquation(variables, { formatNumber = fmtLatex } = {}) {
    return `\\text{B}(${this.params.trials}, ${binomialProbability(this.params, formatNumber)})`;
  }
}

/**
 * Random Phase Noise 2D
 *
 * Generates 2D array of uniform random phase values.
 * Base samples are U(0, 1); shader applies: offset + base * amplitude.
 */
export class RandomPhaseNoise2D extends FunctionTerm2D {
  // Parameters that change base samples; other controls only transform them.
  static baseSampleParameters = Object.freeze(['seed']);

  static shaderType = 'randomphasenoise2d';

  constructor(params = {}) {
    super('random-phase', randomPhase2DParameters(params));
  }

  static isNoise() { return true; }
  static isBipolar() { return false; }

  static getParameterMetadata() {
    return [
      { name: 'amplitude', label: 'A', displayName: 'Amplitude', type: 'number', default: 6.283185307179586, min: 0, max: 1000, step: 0.1, unit: '' },
      { name: 'offset', label: 'x_0', displayName: 'Offset', type: 'number', default: -3.141592653589793, min: -1000, max: 1000, step: 0.1, unit: '' },
      { name: 'seed', label: 'seed', displayName: 'Seed', type: 'integer', default: 1, min: 0, max: 999999, step: 1, unit: '' },
    ];
  }

  static getShaderParams(params) {
    const { offset, amplitude, seed } = randomPhase2DParameters(params);
    return { mean: offset, stdDev: amplitude, seed };
  }

  static getDefaultParams() { return { amplitude: 2 * Math.PI, offset: -Math.PI, seed: 1 }; }

  static getHandleMetadata() {
    return { verticalLines: [], horizontalLines: [], rotationHandles: [], rotatedLines: [] };
  }

  getComplexRange() {
    // The complex generator emits unit phasors, not scalar phase angles.
    return { min: -1, max: 1 };
  }

  getRange() {
    const { amplitude, offset } = this.params;
    return { min: offset, max: offset + amplitude };
  }

  generate(xIndices, yIndices, dimX, dimY) {
    const { amplitude, offset, seed } = this.params;
    const cached = getCached2DBaseSamplesWithRange('randomphase', seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) samples[i] = rng.next();
      return samples;
    });
    const result = new Float64Array(dimX * dimY);
    for (let i = 0; i < result.length; i++) result[i] = cached.samples[i] * amplitude + offset;
    return result;
  }

  getBaseNoiseSamples(dimX, dimY) {
    const cached = getCached2DBaseSamplesWithRange('randomphase', this.params.seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) samples[i] = rng.next();
      return samples;
    });
    return new Float32Array(cached.samples);
  }

  /**
   * Complex random phase: unit-magnitude phasors cos(φ) + j·sin(φ).
   * Pre-computes cos/sin from phase samples. Uses shaderParams override
   * {mean: 0, stdDev: 1} so shader passes values through unchanged.
   */
  getComplexBaseNoiseSamples(dimX, dimY) {
    const { seed } = this.params;
    const len = dimX * dimY;
    const cached = getCached2DBaseSamplesWithRange('randomphase', seed, dimX, dimY, (rng, n) => {
      const samples = new Float64Array(n);
      for (let i = 0; i < n; i++) samples[i] = rng.next();
      return samples;
    });
    const real = new Float32Array(len);
    const imag = new Float32Array(len);
    const base = cached.samples;
    for (let i = 0; i < len; i++) {
      const phi = base[i] * 2 * Math.PI - Math.PI;
      real[i] = Math.cos(phi);
      imag[i] = Math.sin(phi);
    }
    return { real, imag, shaderParams: { mean: 0, stdDev: 1, seed } };
  }

  extractSlice(dimX, dimY, direction, position) {
    const { amplitude, offset, seed } = this.params;
    const cached = getCached2DBaseSamplesWithRange('randomphase', seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) samples[i] = rng.next();
      return samples;
    });
    const base = cached.samples;
    if (direction === 'horizontal') {
      const row = Math.max(0, Math.min(dimY - 1, Math.round(position)));
      const slice = new Float64Array(dimX);
      const start = row * dimX;
      for (let x = 0; x < dimX; x++) slice[x] = base[start + x] * amplitude + offset;
      return slice;
    }
    const col = Math.max(0, Math.min(dimX - 1, Math.round(position)));
    const slice = new Float64Array(dimY);
    for (let y = 0; y < dimY; y++) slice[y] = base[y * dimX + col] * amplitude + offset;
    return slice;
  }

  getEquation(variables = ['x'], { complex = false } = {}) {
    if (complex) return complexNoiseEquation(this.type, this.getEquation(variables), false);
    const { amplitude, offset } = this.params;
    if (offset === -Math.PI && amplitude === 2 * Math.PI) return 'U(−π, π)';
    if (offset === 0 && amplitude === 2 * Math.PI) return 'U(0, 2π)';
    return `U(${fmt(offset)}, ${fmt(offset + amplitude)})`;
  }

  getLatexEquation(variables = ['x'], { complex = false, formatNumber = fmtLatex } = {}) {
    if (complex) return complexNoiseEquation(this.type, this.getLatexEquation(variables, { formatNumber }), true);
    const fmt = formatNumber;
    const { amplitude, offset } = this.params;
    if (offset === -Math.PI && amplitude === 2 * Math.PI) return '\\mathcal{U}(-\\pi, \\pi)';
    if (offset === 0 && amplitude === 2 * Math.PI) return '\\mathcal{U}(0, 2\\pi)';
    return `\\mathcal{U}(${fmt(offset)}, ${fmt(offset + amplitude)})`;
  }
}

/**
 * Poisson Process 2D
 *
 * Generates a 2D spatial Poisson point process (random dots).
 * Each unit-area pixel records occupancy with probability 1 - exp(-lambda).
 * Base samples are {0, 1}; the shader applies base * amplitude.
 */
export class PoissonProcess2D extends FunctionTerm2D {
  // Parameters that change base samples; other controls only transform them.
  static baseSampleParameters = Object.freeze(['seed', 'lambda']);

  static shaderType = 'poissonprocess2d';
  static hasDistinctComplexLaw = true;

  constructor(params = {}) {
    const { rate, amplitude, seed } = poissonProcessParameters({
      ...params, rate: params.lambda ?? params.density ?? 0.05,
    });
    super('poisson-process', { lambda: rate, amplitude, seed });
  }

  static isNoise() { return false; }
  static isDeltaFunction() { return true; }
  static isBipolar() { return true; }

  static getParameterMetadata() {
    return [
      { name: 'lambda', label: '\\lambda', displayName: 'Rate (λ)', type: 'number', default: 0.05, min: 0, max: 10, step: 0.01, unit: '' },
      { name: 'amplitude', label: 'A', displayName: 'Amplitude', type: 'number', default: 1.0, min: -1000, max: 1000, step: 0.1, unit: '' },
      { name: 'seed', label: 'seed', displayName: 'Seed', type: 'integer', default: 1, min: 0, max: 999999, step: 1, unit: '' },
    ];
  }

  static getShaderParams(params) {
    const checked = new PoissonProcess2D(params).params;
    return { mean: 0, stdDev: checked.amplitude, seed: checked.seed };
  }

  static getDefaultParams() { return { lambda: 0.05, amplitude: 1.0, seed: 1 }; }

  static getHandleMetadata() {
    return { verticalLines: [], horizontalLines: [], rotationHandles: [], rotatedLines: [] };
  }

  getComplexRange() {
    const max = Math.abs(this.params.amplitude);
    return { min: -max, max };
  }

  getRange() {
    const { amplitude, lambda } = this.params;
    return lambda === 0 ? { min: 0, max: 0 }
      : { min: Math.min(0, amplitude), max: Math.max(0, amplitude) };
  }

  _getDotSamples(dimX, dimY) {
    const { lambda, seed } = this.params;
    // P(N >= 1), N ~ Poisson(lambda) in a unit-area pixel. expm1
    // preserves small rates; samples store occupancy, not event counts.
    const probability = -Math.expm1(-lambda);
    return getCached2DBaseSamplesWithRange(`poissonprocess:${probability}`, seed, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) samples[i] = rng.next() < probability ? 1 : 0;
      return samples;
    }).samples;
  }

  generate(xIndices, yIndices, dimX, dimY) {
    const base = this._getDotSamples(dimX, dimY);
    return base.map(value => value * this.params.amplitude);
  }

  getBaseNoiseSamples(dimX, dimY) {
    return new Float32Array(this._getDotSamples(dimX, dimY));
  }

  generateComplex(xIndices, yIndices, dimX, dimY) {
    const { real, imag } = this.getComplexBaseNoiseSamples(dimX, dimY);
    return {
      real: Float64Array.from(real, value => value * this.params.amplitude),
      imag: Float64Array.from(imag, value => value * this.params.amplitude),
    };
  }

  /**
   * Complex Poisson process: shared dot positions with random phase per dot.
   * Each event gets φ ~ U(-π, π), producing amplitude * exp(iφ) at dot locations.
   * Dot pattern uses seed, phases use seed+1.
   */
  getComplexBaseNoiseSamples(dimX, dimY) {
    const { seed } = this.params;
    const dots = this._getDotSamples(dimX, dimY);
    // Get random phases for dot locations (seed+1 for independence)
    const cachedPhases = getCached2DBaseSamplesWithRange('poissonphase', seed + 1, dimX, dimY, (rng, len) => {
      const samples = new Float64Array(len);
      for (let i = 0; i < len; i++) samples[i] = rng.next() * 2 * Math.PI - Math.PI;
      return samples;
    });
    const phases = cachedPhases.samples;
    const len = dimX * dimY;
    const real = new Float32Array(len);
    const imag = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      if (dots[i] > 0) {
        real[i] = Math.cos(phases[i]);
        imag[i] = Math.sin(phases[i]);
      }
    }
    return { real, imag };
  }

  extractSlice(dimX, dimY, direction, position) {
    const { amplitude } = this.params;
    const base = this._getDotSamples(dimX, dimY);
    if (direction === 'horizontal') {
      const row = Math.max(0, Math.min(dimY - 1, Math.round(position)));
      const slice = new Float64Array(dimX);
      const start = row * dimX;
      for (let x = 0; x < dimX; x++) slice[x] = base[start + x] * amplitude;
      return slice;
    }
    const col = Math.max(0, Math.min(dimX - 1, Math.round(position)));
    const slice = new Float64Array(dimY);
    for (let y = 0; y < dimY; y++) slice[y] = base[y * dimX + col] * amplitude;
    return slice;
  }

  getEquation(variables = ['x', 'y'], { complex = false } = {}) {
    const { lambda, amplitude } = this.params;
    const scalar = `${fmt(amplitude)} × OccupiedPoisson(λ=${fmt(lambda)})`;
    return complex ? complexNoiseEquation(this.type, scalar) : scalar;
  }

  getLatexEquation(variables = ['x', 'y'], { complex = false, formatNumber = fmtCompactLatex } = {}) {
    const { lambda, amplitude } = this.params;
    const scalar = `${formatNumber(amplitude)} \\cdot \\operatorname{OccupiedPoisson}(\\lambda=${formatNumber(lambda)})`;
    return complex ? complexNoiseEquation(this.type, scalar, true) : scalar;
  }
}

/**
 * Clear the 2D noise cache for a specific seed.
 * Clears entries for all noise types that include this seed.
 */
export function clear2DNoiseCacheForSeed(seed) {
  baseSamples2DCache.deleteSeed(seed);
}

/**
 * Clear entire 2D noise cache.
 */
export function clearAll2DNoiseCache() {
  baseSamples2DCache.clear();
}
