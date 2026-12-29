import { cauchyQuantile } from '../cauchyQuantile.js';
import { binomialNoiseParameters } from './binomialNoiseParameters.js';
import { binomialProbability, complexNoiseEquation, saltPepperEquation, uniformEndpoints } from '../noiseEquation.js';
import { locationScaleNoiseParameters, scaleNoiseParameters, saltPepperNoiseParameters } from './locationScaleNoiseParameters.js';
import { fmt, fmtCompactLatex, fmtWithOffset } from '../equationFormatting.js';
/**
 * Noise function generators for 1D signals
 * Extracted from generators.js
 *
 * OPTIMIZATION NOTE (January 2026):
 * Noise functions now cache base samples (standard distribution) keyed by (seed, length).
 * Parameters like center/width just transform the cached samples, avoiding expensive
 * random number generation on every parameter change.
 *
 * Functions that can be optimized:
 * - Gaussian: cache Z~N(0,1), apply width*Z+center
 * - Uniform: cache U~[-1,1], apply width*U+center
 * - Rayleigh: cache sqrt(-2*ln(1-U)), multiply by sigma
 * - Exponential: cache -ln(1-U), multiply by beta
 * - Lorentz: cache tan(π(u-0.5)), apply width*tan+center
 * - Random Phase: cache φ~U(-π,π), no transformation needed
 * - Binomial: reuse direct trials when they fit, then count with the new p
 *
 * Functions that must regenerate (distribution shape changes with params):
 * - Poisson: λ changes the distribution shape
 * - Salt & Pepper: fraction changes which samples get spikes
 */

import { FunctionTerm1D } from '../FunctionTerm.js';
import { binomialSamples, createRandom } from '../random.js';
import { NoiseSampleCache } from '../NoiseSampleCache.js';

// Global cache for base samples, keyed by "type:seed:length"
// This allows samples to persist across term instance recreations
// Each entry stores: { samples: Float64Array, min: number, max: number }
const baseSamplesCache = new NoiseSampleCache({ maxBytes: 8 * 1024 * 1024, maxEntries: 50 });

/**
 * Get or create cached base samples with min/max range
 * @param {string} type - Noise type identifier
 * @param {number} seed - Random seed
 * @param {number} length - Number of samples
 * @param {function} generator - Function to generate base samples: (rng, length) => Float64Array
 * @returns {{samples: Float64Array, min: number, max: number}} - Cached samples with range
 */
function getCachedBaseSamplesWithRange(type, seed, length, generator) {
  const key = `${type}:${seed}:${length}`;

  const cached = baseSamplesCache.get(key);
  if (cached) return cached;

  const rng = createRandom(seed);
  const samples = generator(rng, length);

  // Compute min/max during generation (O(N) but only once per seed/length)
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < samples.length; i++) {
    if (samples[i] < min) min = samples[i];
    if (samples[i] > max) max = samples[i];
  }

  const entry = { samples, min, max, seed };
  baseSamplesCache.set(key, entry);
  return entry;
}

// Keep each cache key paired with its draw sequence on range and sample paths.
function cachedDistribution(type, generate) {
  return (seed, length) => getCachedBaseSamplesWithRange(type, seed, length, generate);
}

const gaussianBase = cachedDistribution('gaussian', (rng, length) => {
  const samples = new Float64Array(length);
  for (let i = 0; i < length; i++) samples[i] = rng.nextGaussian();
  return samples;
});

const uniformBase = cachedDistribution('uniform', (rng, length) => {
  const samples = new Float64Array(length);
  for (let i = 0; i < length; i++) samples[i] = rng.nextRange(-1, 1);
  return samples;
});

const rayleighBase = cachedDistribution('rayleigh', (rng, length) => {
  const samples = new Float64Array(length);
  for (let i = 0; i < length; i++) samples[i] = Math.sqrt(-2 * Math.log1p(-rng.next()));
  return samples;
});

const lorentzBase = cachedDistribution('lorentz', (rng, length) => {
  const samples = new Float64Array(length);
  for (let i = 0; i < length; i++) samples[i] = cauchyQuantile(rng.next());
  return samples;
});

const exponentialBase = cachedDistribution('exponential', (rng, length) => {
  const samples = new Float64Array(length);
  for (let i = 0; i < length; i++) samples[i] = -Math.log1p(-rng.next());
  return samples;
});

function phaseSamples(rng, length) {
  const samples = new Float64Array(length);
  for (let i = 0; i < length; i++) samples[i] = (rng.next() * 2 * Math.PI) - Math.PI;
  return samples;
}

const randomPhaseBase = cachedDistribution('randomPhase', phaseSamples);
const rayleighPhaseBase = cachedDistribution('rayleigh-phase', phaseSamples);

/**
 * Gaussian Noise function term
 * Generates samples from Normal(μ, σ²) distribution
 * Formula: 𝒩(μ, σ²)
 */
export class GaussianNoiseFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('gaussian-noise', locationScaleNoiseParameters(params));
  }

  /**
   * Noise functions are not bipolar by default (distribution can be shifted)
   * @returns {boolean}
   */
  static isBipolar() {
    return false;
  }

  getComplexRange(length = 128) {
    const real = this.getRange(length);
    const imag = new GaussianNoiseFunctionTerm1D({ ...this.params, seed: this.params.seed + 1 }).getRange(length);
    return { min: Math.min(real.min, imag.min), max: Math.max(real.max, imag.max) };
  }

  /**
   * Get the analytical min/max range of this function.
   * Uses cached raw sample range and applies linear transformation.
   * Formula: scaled = raw * width + center
   * @param {number} [length=128] - Number of samples (needed to look up cached range)
   * @returns {{min: number, max: number}}
   */

  getRange(length = 128) {
    const { center, width, seed } = this.params;

    // Get cached base samples with range (or generate if not cached)
    const cached = gaussianBase(seed, length);

    // Transform: scaled = raw * width + center
    // For width >= 0: min = rawMin * width + center, max = rawMax * width + center
    // For width < 0: min/max swap
    const scaledA = cached.min * width + center;
    const scaledB = cached.max * width + center;
    return { min: Math.min(scaledA, scaledB), max: Math.max(scaledA, scaledB) };
  }

  /**
   * Flag indicating this is a stochastic/noise function
   * Used by UI to show dual-plot (amplitude + histogram)
   * @returns {boolean}
   */
  static isNoise() {
    return true;
  }

  /**
   * Get parameter metadata for UI
   * @returns {Array<Object>}
   */
  static getParameterMetadata() {
    return [
      {
        name: 'center',
        label: '\\mu',
        displayName: 'Mean',
        type: 'number',
        default: 0.0,
        min: -100,
        max: 100,
        step: 0.1,
        unit: ''
      },
      {
        name: 'width',
        label: '\\sigma',
        displayName: 'Std Dev',
        type: 'number',
        default: 1.0,
        min: 0.01,
        max: 100,
        step: 0.1,
        unit: ''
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
        unit: ''
      }
    ];
  }

  /**
   * Generate Gaussian noise values at given indices
   * Uses cached base samples (Z ~ N(0,1)) and applies transformation: width * Z + center
   * @param {number[]} indices - Array of x-values (determines sample count)
   * @returns {number[]} - Array of y-values (random Gaussian samples)
   */
  generate(indices) {
    const { center, width, seed } = this.params;
    const n = indices.length;

    // Get cached base samples Z ~ N(0,1)
    const baseZ = gaussianBase(seed, n).samples;

    // Transform: width * Z + center
    const result = new Array(n);
    for (let i = 0; i < n; i++) {
      result[i] = baseZ[i] * width + center;
    }
    return result;
  }

  /**
   * Generate Gaussian noise values directly into output buffer
   * @param {number[]} indices
   * @param {Float64Array} outputBuffer
   */
  generateInto(indices, outputBuffer) {
    const { center, width, seed } = this.params;
    const n = indices.length;

    // Get cached base samples Z ~ N(0,1)
    const baseZ = gaussianBase(seed, n).samples;

    // Transform: width * Z + center
    for (let i = 0; i < n; i++) {
      outputBuffer[i] = baseZ[i] * width + center;
    }
  }

  /**
   * Generate independent complex Gaussian noise (real and imaginary parts)
   * Uses cached base samples and applies transformation.
   * @param {number[]} indices - Array of x-values (determines sample count)
   * @returns {{ real: Float64Array, imag: Float64Array }} - Complex noise samples
   */
  generateComplex(indices) {
    const { center, width, seed } = this.params;
    const n = indices.length;

    // Get cached base samples for real part (seed)
    const baseReal = gaussianBase(seed, n).samples;

    // Get cached base samples for imag part (seed + 1)
    const baseImag = gaussianBase(seed + 1, n).samples;

    const real = new Float64Array(n);
    const imag = new Float64Array(n);

    for (let i = 0; i < n; i++) {
      real[i] = baseReal[i] * width + center;
      imag[i] = baseImag[i] * width + center;
    }

    return { real, imag };
  }

  /**
   * Generate complex Gaussian noise directly into pre-allocated buffers (zero allocation)
   * @param {number[]} indices - Array of x-values (determines sample count)
   * @param {Float64Array} realBuffer - Pre-allocated buffer for real part
   * @param {Float64Array} imagBuffer - Pre-allocated buffer for imaginary part
   */
  generateComplexInto(indices, realBuffer, imagBuffer) {
    const { center, width, seed } = this.params;
    const n = indices.length;

    const baseReal = gaussianBase(seed, n).samples;

    const baseImag = gaussianBase(seed + 1, n).samples;

    for (let i = 0; i < n; i++) {
      realBuffer[i] = baseReal[i] * width + center;
      imagBuffer[i] = baseImag[i] * width + center;
    }
  }

  /**
   * Indicates this noise function can generate independent complex samples
   * @returns {boolean}
   */
  static supportsComplex() {
    return true;
  }

  /**
   * Get equation string
   * @param {string[]} variables - Variable names (unused for noise)
   * @returns {string}
   */
  getEquation(variables = ['x'], { complex = false } = {}) {
    if (complex) return complexNoiseEquation(this.type, this.getEquation(variables), false);
    const { center, width } = this.params;


    return `𝒩(${fmt(center)}, ${fmt(width)}²)`;
  }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names (unused for noise)
   * @returns {string}
   */
  getLatexEquation(variables = ['x'], { complex = false, formatNumber = fmtCompactLatex } = {}) {
    if (complex) return complexNoiseEquation(this.type, this.getLatexEquation(variables, { formatNumber }), true);
    const { center, width } = this.params;

    const fmt = formatNumber;

    // Return distribution notation: N(μ, σ²)
    return `\\mathcal{N}(${fmt(center)}, ${fmt(width)}^2)`;
  }

  /**
   * Get display name based on parameters
   * @returns {string}
   */
  getDisplayName() {
    return 'Gaussian Noise';
  }

  /**
   * Deserialize from JSON
   * @param {Object} json
   * @returns {GaussianNoiseFunctionTerm1D}
   */
  static fromJSON(json) {
    return new GaussianNoiseFunctionTerm1D(json.params);
  }
}

/**
 * Uniform Noise function term
 * Generates random values uniformly in range [μ - h, μ + h]
 * Formula: A₀ × U(μ - h, μ + h)
 */
export class UniformNoiseFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('uniform-noise', locationScaleNoiseParameters(params));
  }

  static isBipolar() {
    return false;
  }

  /**
   * Get the analytical min/max range of this function.
   * Uniform noise has known bounds: [center - width, center + width].
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { center, width } = this.params;
    return { min: center - width, max: center + width };
  }

  static isNoise() {
    return true;
  }

  static getParameterMetadata() {
    return [
      {
        name: 'center',
        label: '\\mu',
        displayName: 'Mean',
        type: 'number',
        default: 0.0,
        min: -1000,
        max: 1000,
        step: 0.1,
        unit: ''
      },
      {
        name: 'width',
        label: 'h',
        displayName: 'Half-Width',
        type: 'number',
        default: 1.0,
        min: 0.0,
        max: 1000,
        step: 0.1,
        unit: ''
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
        unit: ''
      }
    ];
  }

  generate(indices) {
    const { center, width, seed } = this.params;
    const n = indices.length;

    // Get cached base samples U ~ [-1, 1]
    const baseU = uniformBase(seed, n).samples;

    // Transform: center + width * U
    const result = new Array(n);
    for (let i = 0; i < n; i++) {
      result[i] = center + baseU[i] * width;
    }
    return result;
  }

  generateInto(indices, outputBuffer) {
    const { center, width, seed } = this.params;
    const n = indices.length;

    // Get cached base samples U ~ [-1, 1]
    const baseU = uniformBase(seed, n).samples;

    for (let i = 0; i < n; i++) {
      outputBuffer[i] = center + baseU[i] * width;
    }
  }

  /**
   * Generate complex-valued uniform samples as two independent uniform streams
   * Uses cached base samples and applies transformation.
   * Returns { real: Float64Array, imag: Float64Array } aligned to `indices`.
   */
  generateComplex(indices) {
    const { center, width, seed } = this.params;
    const n = indices.length;

    if (width === 0) {
      return {
        real: new Float64Array(n).fill(center),
        imag: new Float64Array(n).fill(center)
      };
    }

    // Get cached base samples for real part
    const baseReal = uniformBase(seed, n).samples;

    // Get cached base samples for imag part (seed + 1)
    const baseImag = uniformBase(seed + 1, n).samples;

    const real = new Float64Array(n);
    const imag = new Float64Array(n);

    for (let i = 0; i < n; i++) {
      real[i] = center + baseReal[i] * width;
      imag[i] = center + baseImag[i] * width;
    }
    return { real, imag };
  }

  /**
   * Generate complex uniform noise directly into pre-allocated buffers (zero allocation)
   * @param {number[]} indices - Array of x-values (determines sample count)
   * @param {Float64Array} realBuffer - Pre-allocated buffer for real part
   * @param {Float64Array} imagBuffer - Pre-allocated buffer for imaginary part
   */
  generateComplexInto(indices, realBuffer, imagBuffer) {
    const { center, width, seed } = this.params;
    const n = indices.length;

    if (width === 0) {
      realBuffer.fill(center, 0, n);
      imagBuffer.fill(center, 0, n);
      return;
    }

    const baseReal = uniformBase(seed, n).samples;

    const baseImag = uniformBase(seed + 1, n).samples;

    for (let i = 0; i < n; i++) {
      realBuffer[i] = center + baseReal[i] * width;
      imagBuffer[i] = center + baseImag[i] * width;
    }
  }

  static supportsComplex() {
    return true;
  }

  getEquation(variables = ['x'], { complex = false } = {}) {
    if (complex) return complexNoiseEquation(this.type, this.getEquation(variables), false);
    const { center, width } = this.params;
    return `U(${fmtWithOffset(fmt(center), width, fmt)}, ${fmt(center)} + ${fmt(width)})`;
  }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names (unused for noise)
   * @returns {string}
   */
  getLatexEquation(variables = ['x'], { complex = false, formatNumber = fmtCompactLatex } = {}) {
    if (complex) return complexNoiseEquation(this.type, this.getLatexEquation(variables, { formatNumber }), true);
    return `\\mathcal{U}(${uniformEndpoints(this.params, formatNumber)})`;
  }

  getDisplayName() {
    return 'Uniform Noise';
  }

  static fromJSON(json) {
    return new UniformNoiseFunctionTerm1D(json.params);
  }
}

/**
 * Poisson Noise function term
 * Generates integer values from a Poisson distribution with mean λ (lambda)
 * Formula: Poisson(λ)
 * No amplitude parameter; values are discrete non-negative integers
 */
export class PoissonNoiseFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('poisson-noise', scaleNoiseParameters(params));
  }

  static isBipolar() {
    return false; // Poisson is non-negative
  }

  #getBaseSamples(length) {
    const { center: lambda, seed } = this.params;

    // Cache key includes lambda since distribution shape depends on it
    return getCachedBaseSamplesWithRange(`poisson:${lambda}`, seed, length, (rng, len) => {
      const samples = new Float64Array(len);
      if (lambda === 0) return samples;
      for (let i = 0; i < len; i++) {
        samples[i] = rng.nextPoisson(lambda);
      }
      return samples;
    });
  }

  /**
   * Get the analytical min/max range of this function.
   * Poisson samples are cached per (seed, lambda, length) - range comes from cache.
   * @param {number} [length=128] - Number of samples (needed to look up cached range)
   * @returns {{min: number, max: number}}
   */
  getRange(length = 128) {
    const cached = this.#getBaseSamples(length);
    // Poisson samples are used directly (no transformation)
    return { min: cached.min, max: cached.max };
  }

  static isNoise() {
    return true;
  }

  /**
   * Returns true if this noise distribution produces discrete (integer) values
   * @returns {boolean}
   */
  static isDiscrete() {
    return true;
  }

  static getParameterMetadata() {
    return [
      {
        name: 'center',
        label: '\u03BB',
        displayName: 'Mean (λ)',
        type: 'number',
        default: 1.0,
        min: 0.0,
        max: 1000,
        step: 1.0,
        unit: ''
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
        unit: ''
      }
    ];
  }

  generate(indices) {
    return Array.from(this.#getBaseSamples(indices.length).samples);
  }

  generateInto(indices, outputBuffer) {
    const samples = this.#getBaseSamples(indices.length).samples;
    for (let i = 0; i < samples.length; i++) {
      outputBuffer[i] = samples[i];
    }
  }

  getEquation() {
    const { center } = this.params;
    return `Pois(${fmt(center)})`;
  }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names (unused for noise)
   * @returns {string}
   */
  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const { center } = this.params;

    const fmt = formatNumber;

    return `\\mathrm{Poisson}(${fmt(center)})`;
  }

  getDisplayName() {
    return 'Poisson Noise';
  }

  static fromJSON(json) {
    return new PoissonNoiseFunctionTerm1D(json.params);
  }
}

/**
 * Rayleigh Noise function term
 * Generates positive-valued samples from a Rayleigh distribution with scale σ
 * Formula: R = sqrt(-2 σ^2 ln(1 - U)) where U ~ Uniform(0,1)
 * No amplitude parameter; values are non-negative.
 */
export class RayleighNoiseFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('rayleigh-noise', scaleNoiseParameters(params));
  }

  static isBipolar() {
    return false;
  }

  getComplexRange(length = 128) {
    const { max } = this.getRange(length);
    return { min: -max, max };
  }

  /**
   * Get the analytical min/max range of this function.
   * Uses cached raw sample range and applies linear scaling.
   * Formula: scaled = sigma * raw (where raw is unit Rayleigh)
   * @param {number} [length=128] - Number of samples (needed to look up cached range)
   * @returns {{min: number, max: number}}
   */

  getRange(length = 128) {
    const { center, seed } = this.params;
    const sigma = center;

    // Get cached base samples with range
    const cached = rayleighBase(seed, length);

    // Transform: scaled = sigma * raw (Rayleigh is always non-negative)
    return { min: sigma * cached.min, max: sigma * cached.max };
  }

  static isNoise() {
    return true;
  }

  static getParameterMetadata() {
    return [
      {
        name: 'center',
        label: '\u03C3',
        displayName: 'Sigma',
        type: 'number',
        default: 1.0,
        min: 0.0,
        max: 1000,
        step: 0.1,
        unit: ''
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
        unit: ''
      }
    ];
  }

  generate(indices) {
    const { center, seed } = this.params;
    const sigma = center;
    const n = indices.length;

    // Get cached base samples: sqrt(-2 * ln(1 - U)) where U ~ (0, 1)
    // This is the "unit Rayleigh" (σ = 1)
    const baseRayleigh = rayleighBase(seed, n).samples;

    // Transform: sigma * base
    const result = new Array(n);
    for (let i = 0; i < n; i++) {
      result[i] = sigma * baseRayleigh[i];
    }
    return result;
  }

  generateInto(indices, outputBuffer) {
    const { center, seed } = this.params;
    const sigma = center;
    const n = indices.length;

    // Get cached base samples: sqrt(-2 * ln(1 - U)) where U ~ (0, 1)
    const baseRayleigh = rayleighBase(seed, n).samples;

    for (let i = 0; i < n; i++) {
      outputBuffer[i] = sigma * baseRayleigh[i];
    }
  }

  getEquation(variables = ['x'], { complex = false } = {}) {
    if (complex) return complexNoiseEquation(this.type, this.getEquation(variables), false);
    const { center } = this.params;
    return `Rayleigh(${fmt(center)})`;
  }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names (unused for noise)
   * @returns {string}
   */
  getLatexEquation(variables = ['x'], { complex = false, formatNumber = fmtCompactLatex } = {}) {
    if (complex) return complexNoiseEquation(this.type, this.getLatexEquation(variables, { formatNumber }), true);
    const { center } = this.params;

    const fmt = formatNumber;

    return `\\mathrm{Rayleigh}(${fmt(center)})`;
  }

  getDisplayName() {
    return 'Rayleigh Noise';
  }

  /**
   * Generate complex Rayleigh noise: Rayleigh magnitude × uniform phase phasor
   * Uses cached base samples for both magnitude and phase.
   * @param {number[]} indices
   * @returns {{ real: Float64Array, imag: Float64Array }}
   */
  generateComplex(indices) {
    const { center, seed } = this.params;
    const sigma = center;
    const n = indices.length;

    // Get cached base Rayleigh samples (unit σ = 1)
    const baseMag = rayleighBase(seed, n).samples;

    // Get cached base phase samples ~ U(-π, π)
    const basePhase = rayleighPhaseBase(seed + 1, n).samples;

    const real = new Float64Array(n);
    const imag = new Float64Array(n);

    for (let i = 0; i < n; i++) {
      const r = sigma * baseMag[i];
      const phi = basePhase[i];
      real[i] = r * Math.cos(phi);
      imag[i] = r * Math.sin(phi);
    }

    return { real, imag };
  }

  /**
   * Generate complex Rayleigh noise directly into pre-allocated buffers (zero allocation)
   * @param {number[]} indices - Array of x-values
   * @param {Float64Array} realBuffer - Pre-allocated buffer for real part
   * @param {Float64Array} imagBuffer - Pre-allocated buffer for imaginary part
   */
  generateComplexInto(indices, realBuffer, imagBuffer) {
    const { center, seed } = this.params;
    const sigma = center;
    const n = indices.length;

    const baseMag = rayleighBase(seed, n).samples;

    const basePhase = rayleighPhaseBase(seed + 1, n).samples;

    for (let i = 0; i < n; i++) {
      const r = sigma * baseMag[i];
      const phi = basePhase[i];
      realBuffer[i] = r * Math.cos(phi);
      imagBuffer[i] = r * Math.sin(phi);
    }
  }

  /**
   * Indicates this noise function supports complex generation
   * @returns {boolean}
   */
  static supportsComplex() {
    return true;
  }

  static fromJSON(json) {
    return new RayleighNoiseFunctionTerm1D(json.params);
  }
}

/**
 * Lorentz (Cauchy) Noise function term
 * Generates samples from Cauchy(x0, gamma) distribution
 * Formula: x = x0 + gamma * tan(pi*(u - 0.5)), where u ~ Uniform(0,1)
 */
export class LorentzNoiseFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('lorentz-noise', locationScaleNoiseParameters(params));
  }

  static isBipolar() {
    return false;
  }

  getComplexRange(length = 128) {
    const real = this.getRange(length);
    const imag = new LorentzNoiseFunctionTerm1D({ ...this.params, seed: this.params.seed + 1 }).getRange(length);
    return { min: Math.min(real.min, imag.min), max: Math.max(real.max, imag.max) };
  }

  /**
   * Get the analytical min/max range of this function.
   * Uses cached raw sample range and applies linear transformation.
   * Formula: scaled = center + gamma * raw (where raw is unit Cauchy)
   * @param {number} [length=128] - Number of samples (needed to look up cached range)
   * @returns {{min: number, max: number}}
   */

  getRange(length = 128) {
    const { center, width, seed } = this.params;
    const gamma = width;

    // Get cached base samples with range
    const cached = lorentzBase(seed, length);

    // Transform: scaled = center + gamma * raw
    return { min: center + gamma * cached.min, max: center + gamma * cached.max };
  }

  static isNoise() {
    return true;
  }

  static getParameterMetadata() {
    return [
      {
        name: 'center',
        label: 'x_0',
        displayName: 'Center',
        type: 'number',
        default: 0.0,
        min: -1000,
        max: 1000,
        step: 0.1,
        unit: ''
      },
      {
        name: 'width',
        label: '\u03B3',
        displayName: 'Scale (γ)',
        type: 'number',
        default: 1.0,
        min: 0.0,
        max: 1000,
        step: 0.1,
        unit: ''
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
        unit: ''
      }
    ];
  }

  generate(indices) {
    const { center, width, seed } = this.params;
    const gamma = width;
    const n = indices.length;

    // Get cached base samples: tan(π(u - 0.5)) where U ~ (0, 1)
    // This is the "unit Cauchy" (γ = 1, x₀ = 0)
    const baseTan = lorentzBase(seed, n).samples;

    // Transform: center + gamma * tan
    const result = new Array(n);
    for (let i = 0; i < n; i++) {
      result[i] = center + gamma * baseTan[i];
    }
    return result;
  }

  generateInto(indices, outputBuffer) {
    const { center, width, seed } = this.params;
    const gamma = width;
    const n = indices.length;

    // Get cached base samples: tan(π(u - 0.5)) where U ~ (0, 1)
    const baseTan = lorentzBase(seed, n).samples;

    for (let i = 0; i < n; i++) {
      outputBuffer[i] = center + gamma * baseTan[i];
    }
  }

  getEquation(variables = ['x'], { complex = false } = {}) {
    if (complex) return complexNoiseEquation(this.type, this.getEquation(variables), false);
    const { center, width } = this.params;
    return `Cauchy(${fmt(center)}, ${fmt(width)})`;
  }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names (unused for noise)
   * @returns {string}
   */
  getLatexEquation(variables = ['x'], { complex = false, formatNumber = fmtCompactLatex } = {}) {
    if (complex) return complexNoiseEquation(this.type, this.getLatexEquation(variables, { formatNumber }), true);
    const { center, width } = this.params;

    const fmt = formatNumber;

    return `\\mathrm{Cauchy}(${fmt(center)}, ${fmt(width)})`;
  }

  getDisplayName() {
    return 'Lorentz Noise';
  }

  /**
   * Generate complex Cauchy noise: independent Cauchy samples for real and imaginary parts
   * Uses cached base samples.
   * @param {number[]} indices
   * @returns {{ real: Float64Array, imag: Float64Array }}
   */
  generateComplex(indices) {
    const { center, width, seed } = this.params;
    const gamma = width;
    const n = indices.length;

    // Get cached base samples for real part
    const baseReal = lorentzBase(seed, n).samples;

    // Get cached base samples for imag part (seed + 1)
    const baseImag = lorentzBase(seed + 1, n).samples;

    const real = new Float64Array(n);
    const imag = new Float64Array(n);

    for (let i = 0; i < n; i++) {
      real[i] = center + gamma * baseReal[i];
      imag[i] = center + gamma * baseImag[i];
    }

    return { real, imag };
  }

  /**
   * Generate complex Lorentz noise directly into pre-allocated buffers (zero allocation)
   * @param {number[]} indices - Array of x-values
   * @param {Float64Array} realBuffer - Pre-allocated buffer for real part
   * @param {Float64Array} imagBuffer - Pre-allocated buffer for imaginary part
   */
  generateComplexInto(indices, realBuffer, imagBuffer) {
    const { center, width, seed } = this.params;
    const gamma = width;
    const n = indices.length;

    const baseReal = lorentzBase(seed, n).samples;

    const baseImag = lorentzBase(seed + 1, n).samples;

    for (let i = 0; i < n; i++) {
      realBuffer[i] = center + gamma * baseReal[i];
      imagBuffer[i] = center + gamma * baseImag[i];
    }
  }

  /**
   * Indicates this noise function supports complex generation
   * @returns {boolean}
   */
  static supportsComplex() {
    return true;
  }

  static fromJSON(json) {
    return new LorentzNoiseFunctionTerm1D(json.params);
  }
}

/**
 * Exponential Noise function term
 * Generates samples from Exponential(β) distribution (mean = β, β > 0)
 * Generation via inverse CDF: x = -β * ln(1 - u), u ~ Uniform(0,1)
 */
export class ExponentialNoiseFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('exponential-noise', scaleNoiseParameters(params));
  }

  static isBipolar() {
    return false;
  }

  /**
   * Get the analytical min/max range of this function.
   * Uses cached raw sample range and applies linear scaling.
   * Formula: scaled = beta * raw (where raw is unit Exponential)
   * @param {number} [length=128] - Number of samples (needed to look up cached range)
   * @returns {{min: number, max: number}}
   */
  getRange(length = 128) {
    const { center, seed } = this.params;
    const beta = center;

    // Get cached base samples with range
    const cached = exponentialBase(seed, length);

    // Transform: scaled = beta * raw (Exponential is always non-negative)
    return { min: beta * cached.min, max: beta * cached.max };
  }

  static isNoise() {
    return true;
  }

  static getParameterMetadata() {
    return [
      {
        name: 'center',
        label: '\u03B2',
        displayName: 'Mean',
        type: 'number',
        default: 1.0,
        min: 0.0,
        max: 1000,
        step: 0.1,
        unit: ''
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
        unit: ''
      }
    ];
  }

  generate(indices) {
    const { center, seed } = this.params;
    const beta = center;
    const n = indices.length;

    // Get cached base samples: -ln(1-U) ~ Exp(1)
    const baseSamples = exponentialBase(seed, n).samples;

    // Apply scale transformation: beta * base
    const result = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      result[i] = beta * baseSamples[i];
    }
    return result;
  }

  generateInto(indices, outputBuffer) {
    const { center, seed } = this.params;
    const beta = center;
    const n = indices.length;

    // Get cached base samples: -ln(1-U) ~ Exp(1)
    const baseSamples = exponentialBase(seed, n).samples;

    for (let i = 0; i < n; i++) {
      outputBuffer[i] = beta * baseSamples[i];
    }
  }

  getEquation() {
    const { center } = this.params;
    return `Exp(scale=${fmt(center)})`;
  }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names (unused for noise)
   * @returns {string}
   */
  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const { center } = this.params;

    const fmt = formatNumber;

    return `\\mathrm{Exp}(\\text{scale}=${fmt(center)})`;
  }

  getDisplayName() {
    return 'Exponential Noise';
  }

  static fromJSON(json) {
    return new ExponentialNoiseFunctionTerm1D(json.params);
  }
}

/**
 * Salt & Pepper Noise function term
 * Each sample is independently one of {center, center + width, center - width}
 * with probabilities: (1 - f), f/2, f/2 respectively.
 */
export class SaltAndPepperNoiseFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('salt-and-pepper-noise', saltPepperNoiseParameters(params));
  }

  static isBipolar() {
    return false;
  }

  /**
   * Get the analytical min/max range of this function.
   * Salt & pepper has known bounds: [center - width, center + width].
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { center, width } = this.params;
    return { min: center - width, max: center + width };
  }

  static isNoise() {
    return true;
  }

  static getParameterMetadata() {
    return [
      {
        name: 'center',
        label: 'x_0',
        displayName: 'Center',
        type: 'number',
        default: 0,
        min: -1000,
        max: 1000,
        step: 0.1,
        unit: ''
      },
      {
        name: 'width',
        label: 'A',
        displayName: 'Amplitude',
        type: 'number',
        default: 1,
        min: 0,
        max: 1000,
        step: 0.1,
        unit: ''
      },
      {
        name: 'fraction',
        label: 'f',
        displayName: 'Fraction',
        type: 'number',
        default: 0.05,
        min: 0,
        max: 1,
        step: 0.01,
        unit: ''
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
        unit: ''
      }
    ];
  }

  generate(indices) {
    const { center, width, fraction, seed } = this.params;
    const rng = createRandom(seed);
    const f = fraction;
    const half = f / 2;
    return indices.map(() => {
      const r = rng.next();
      if (r < half) return center + width; // salt
      else if (r < f) return center - width; // pepper
      return center; // unchanged
    });
  }

  generateInto(indices, outputBuffer) {
    const { center, width, fraction, seed } = this.params;
    const rng = createRandom(seed);
    const f = fraction;
    const half = f / 2;
    const n = indices.length;

    for (let i = 0; i < n; i++) {
      const r = rng.next();
      if (r < half) outputBuffer[i] = center + width; // salt
      else if (r < f) outputBuffer[i] = center - width; // pepper
      else outputBuffer[i] = center; // unchanged
    }
  }

  getEquation() { return saltPepperEquation(this.params); }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names (unused for noise)
   * @returns {string}
   */
  getLatexEquation(variables, { formatNumber } = {}) { return saltPepperEquation(this.params, true, formatNumber); }

  getDisplayName() {
    return 'Salt & Pepper Noise';
  }

  static fromJSON(json) {
    return new SaltAndPepperNoiseFunctionTerm1D(json.params);
  }
}

/**
 * Binomial Noise function term
 * Generates Binomial(n, p) samples with center = μ = n * p.
 * The output is an integer X ∈ {0,1,...,n}; there is no amplitude parameter.
 */
export class BinomialNoiseFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('binomial-noise', binomialNoiseParameters(params));
  }

  static isBipolar() {
    return false;
  }

  /**
   * Get the analytical min/max range of this function.
   * Binomial has known bounds: [0, n] where n is the number of trials.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { trials } = this.params;
    const n = trials;
    return { min: 0, max: n };
  }

  static isNoise() {
    return true;
  }

  /**
   * Returns true if this noise distribution produces discrete (integer) values
   * @returns {boolean}
   */
  static isDiscrete() {
    return true;
  }

  static getParameterMetadata() {
    return [
      // Binomial intentionally exposes only mean (center), trials (n), and seed.
      {
        name: 'center',
        label: '\u03BC',
        displayName: 'Mean',
        type: 'number',
        default: 0.5,
        min: 0,
        max: 1000,
        step: 0.1,
        unit: ''
      },
      {
        name: 'trials',
        label: 'n',
        displayName: 'Trials',
        type: 'integer',
        default: 1,
        min: 1,
        max: 1000,
        step: 1,
        unit: ''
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
        unit: ''
      }
    ];
  }

  #getBaseSamples(length) {
    const { center, trials, seed } = this.params;
    return getCachedBaseSamplesWithRange(`binomial:${trials}:${center}`, seed, length,
      (rng, len) => binomialSamples(rng, len, this.params, baseSamplesCache)).samples;
  }

  generate(indices) {
    return Array.from(this.#getBaseSamples(indices.length));
  }

  generateInto(indices, outputBuffer) {
    const samples = this.#getBaseSamples(indices.length);
    for (let i = 0; i < samples.length; i++) outputBuffer[i] = samples[i];
  }

  getEquation() {
    return `B(${this.params.trials}, ${binomialProbability(this.params)})`;
  }

  getLatexEquation(variables, { formatNumber = fmtCompactLatex } = {}) {
    return `\\mathrm{Binomial}(${this.params.trials}, ${binomialProbability(this.params, formatNumber)})`;
  }

  getDisplayName() {
    return 'Binomial Noise';
  }

  static fromJSON(json) {
    return new BinomialNoiseFunctionTerm1D(json.params);
  }
}

/**
 * Random Phase noise term
 * Generates uniform random phase values in [-π, +π]. Only a seed parameter.
 */
export class RandomPhaseNoiseFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('random-phase', {
      seed: params.seed ?? 1
    });
    if (!Number.isFinite(this.params.seed)) throw new RangeError('Noise seed must be finite.');
  }

  static isBipolar() {
    return false;
  }

  getComplexRange() {
    return { min: -1, max: 1 };
  }

  /**
   * Get the analytical min/max range of this function.
   * Random phase is uniform in [-π, π].
   * @returns {{min: number, max: number}}
   */

  getRange() {
    return { min: -Math.PI, max: Math.PI };
  }

  static isNoise() {
    return true;
  }

  static getParameterMetadata() {
    return [
      {
        name: 'seed',
        label: 'seed',
        displayName: 'Seed',
        type: 'integer',
        default: 1,
        min: 0,
        max: 999999,
        step: 1,
        unit: ''
      }
    ];
  }

  generate(indices) {
    const { seed } = this.params;
    const n = indices.length;

    // Get cached random phase samples: phi ~ U(-π, π)
    const baseSamples = randomPhaseBase(seed, n).samples;

    // Public results are caller-owned; generateInto serves reusable hot buffers.
    return new Float64Array(baseSamples);
  }

  generateInto(indices, outputBuffer) {
    const { seed } = this.params;
    const n = indices.length;

    const baseSamples = randomPhaseBase(seed, n).samples;

    for (let i = 0; i < n; i++) {
      outputBuffer[i] = baseSamples[i];
    }
  }

  /**
   * Generate complex phasors from random phase: real = cos(phi), imag = sin(phi).
   * Uses cached phase samples.
   * Returns { real: Float64Array, imag: Float64Array } aligned to `indices`.
   */
  generateComplex(indices) {
    const { seed } = this.params;
    const n = indices.length;

    // Get cached random phase samples
    const baseSamples = randomPhaseBase(seed, n).samples;

    const real = new Float64Array(n);
    const imag = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      real[i] = Math.cos(baseSamples[i]);
      imag[i] = Math.sin(baseSamples[i]);
    }
    return { real, imag };
  }

  /**
   * Generate complex phasors directly into pre-allocated buffers (zero allocation)
   * @param {number[]} indices - Array of x-values
   * @param {Float64Array} realBuffer - Pre-allocated buffer for real part
   * @param {Float64Array} imagBuffer - Pre-allocated buffer for imaginary part
   */
  generateComplexInto(indices, realBuffer, imagBuffer) {
    const { seed } = this.params;
    const n = indices.length;

    const baseSamples = randomPhaseBase(seed, n).samples;

    for (let i = 0; i < n; i++) {
      realBuffer[i] = Math.cos(baseSamples[i]);
      imagBuffer[i] = Math.sin(baseSamples[i]);
    }
  }

  static supportsComplex() {
    return true;
  }

  getEquation(variables = ['x'], { complex = false } = {}) {
    if (complex) return complexNoiseEquation(this.type, this.getEquation(variables), false);
    return 'U(−π, π)';
  }

  /**
   * Get LaTeX equation string
   * @param {string[]} variables - Variable names (unused for noise)
   * @returns {string}
   */
  getLatexEquation(variables = ['x'], { complex = false, formatNumber } = {}) {
    if (complex) return complexNoiseEquation(this.type, this.getLatexEquation(variables, { formatNumber }), true);
    return '\\mathcal{U}(-\\pi, \\pi)';
  }

  getDisplayName() {
    return 'Random Phase';
  }

  static fromJSON(json) {
    return new RandomPhaseNoiseFunctionTerm1D(json.params);
  }
}
