import { createBinomialSampler, createPoissonSampler, validateBinomialParameters, validatePoissonMean } from './discreteNoiseSampling.js';

/**
 * Seedable PRNG helper for stochastic functions
 *
 * Saved signals use Tommy Ettinger's Mulberry32 sequence. See the
 * Mulberry32 references in THIRD_PARTY_NOTICES.md. The polar form of the
 * Box–Muller transform produces pairs of Gaussian samples.
 *
 * @module random
 */

export const DIRECT_BINOMIAL_TRIALS = 20;
export const POISSON_TABLE_MINIMUM = 30;
const UNIFORM_SCALE = 2 ** 32;

/**
 * Create a seedable PRNG using mulberry32 algorithm.
 *
 * @param {number} seed - Integer seed value (will be converted to unsigned 32-bit)
 * @returns {{next: () => number, nextGaussian: () => number, nextInt: (max: number) => number}}
 *   RNG object with:
 *   - next(): uniform [0, 1)
 *   - nextGaussian(): standard normal N(0, 1)
 *   - nextInt(max): integer in [0, max)
 *
 * @example
 * const rng = createRandom(12345);
 * console.log(rng.next());         // 0.979728...
 * console.log(rng.nextGaussian()); // -1.940123...
 * console.log(rng.nextInt(100));   // 81
 */
export function createRandom(seed) {
  // Ensure seed is a valid unsigned 32-bit integer
  let state = seed >>> 0; // Zero is a valid mulberry32 state.

  /**
   * One Mulberry32 draw scaled to [0, 1).
   */
  function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / UNIFORM_SCALE;
  }

  // Box-Muller transform state for Gaussian generation
  let spare = null;
  // Distribution tables belong to this stream and are rebuilt only when its
  // shape parameters change. The uniform PRNG sequence remains unchanged.
  let poissonMean = NaN, poissonSampler;
  let binomialTrials = NaN, binomialProbability = NaN, binomialSampler;
  const uniformMidpoint = () => next() + 0.5 / UNIFORM_SCALE;

  /**
   * Generate standard normal N(0, 1) value using Box-Muller transform.
   * Returns values with mean 0 and standard deviation 1.
   */
  function nextGaussian() {
    if (spare !== null) {
      const val = spare;
      spare = null;
      return val;
    }

    // Box-Muller transform: convert two uniform values to two Gaussian values
    let u, v, s;
    do {
      u = next() * 2 - 1; // Uniform [-1, 1)
      v = next() * 2 - 1;
      s = u * u + v * v;
    } while (s >= 1 || s === 0);

    const mul = Math.sqrt((-2 * Math.log(s)) / s);
    spare = v * mul; // Cache second value for next call
    return u * mul;
  }

  /**
   * Generate uniform integer in [0, max)
   * @param {number} max - Upper bound (exclusive)
   */
  function nextInt(max) {
    return Math.floor(next() * max);
  }

  /**
   * Generate uniform value in [min, max)
   * @param {number} min - Lower bound (inclusive)
   * @param {number} max - Upper bound (exclusive)
   */
  function nextRange(min, max) {
    return min + next() * (max - min);
  }

  /**
   * Generate exponential value with rate parameter lambda
   * @param {number} lambda - Rate parameter (default 1)
   */
  function nextExponential(lambda = 1) {
    // Inverse transform sampling: -ln(U) / λ
    return -Math.log(1 - next()) / lambda;
  }

  /**
   * Generate Poisson-distributed integer with mean lambda
   * Uses Knuth for small means and a cached inverse CDF for larger means
   * @param {number} lambda - Mean of Poisson distribution
   */
  function nextPoisson(lambda) {
    if (lambda !== poissonMean) {
      validatePoissonMean(lambda);
      poissonSampler = lambda >= POISSON_TABLE_MINIMUM ? createPoissonSampler(lambda) : undefined;
      poissonMean = lambda;
    }
    if (lambda < POISSON_TABLE_MINIMUM) {
      // Knuth algorithm for small lambda
      const L = Math.exp(-lambda);
      let k = 0;
      let p = 1;
      do {
        k++;
        p *= next();
      } while (p > L);
      return k - 1;
    } else {
      return poissonSampler(uniformMidpoint());
    }
  }

  /**
   * Generate binomial-distributed integer (number of successes in n trials)
   * @param {number} n - Number of trials
   * @param {number} p - Probability of success per trial
   */
  function nextBinomial(n, p) {
    if (n !== binomialTrials || p !== binomialProbability) {
      validateBinomialParameters(n, p);
      binomialSampler = n > DIRECT_BINOMIAL_TRIALS ? createBinomialSampler(n, p) : undefined;
      binomialTrials = n;
      binomialProbability = p;
    }
    // Direct simulation for small n
    if (n <= DIRECT_BINOMIAL_TRIALS) {
      let successes = 0;
      // Count without a branch on each random outcome. Preserve strict ties
      // and the same n uniforms per sample for saved, seeded signals.
      for (let i = 0; i < n; i++) {
        successes += Number(next() < p);
      }
      return successes;
    } else {
      return binomialSampler(uniformMidpoint());
    }
  }

  return {
    next,
    nextGaussian,
    nextInt,
    nextRange,
    nextExponential,
    nextPoisson,
    nextBinomial,
  };
}

/**
 * Generate a count field from the start of a fresh seeded stream. For small
 * trial counts a Mean edit changes only the success threshold. Keep the
 * original 32-bit draws inside the caller's existing noise cache, leaving
 * room for the count field and a second channel or upload.
 */
export function binomialSamples(rng, length, { center, trials, seed }, cache) {
  const p = center / trials;
  validateBinomialParameters(trials, p);
  const samples = new Float64Array(length);
  if (p === 0) return samples;
  if (p === 1) return samples.fill(trials);
  const count = length * trials;
  const bytes = count * Uint32Array.BYTES_PER_ELEMENT + 2 * samples.byteLength;
  if (trials > DIRECT_BINOMIAL_TRIALS || bytes > cache.maxBytes) {
    for (let i = 0; i < length; i++) samples[i] = rng.nextBinomial(trials, p);
    return samples;
  }
  // Multiplication by 2^32 is exact. A draw equal to the threshold
  // still counts as a failed trial.
  const key = `binomial-draws:${seed}:${count}`;
  let draws = cache.get(key)?.samples;
  if (!draws) {
    draws = new Uint32Array(count);
    for (let i = 0; i < count; i++) draws[i] = rng.next() * UNIFORM_SCALE;
    cache.set(key, { samples: draws, seed });
  }
  const threshold = p * UNIFORM_SCALE;
  for (let i = 0, k = 0; i < length; i++) {
    let successes = 0;
    for (let j = 0; j < trials; j++) successes += Number(draws[k++] < threshold);
    samples[i] = successes;
  }
  return samples;
}

/**
 * Convenience function to generate a hash-based seed from any value
 * Useful for creating deterministic seeds from strings or other inputs
 *
 * @param {*} value - Any value to hash
 * @returns {number} Unsigned 32-bit integer seed
 */
export function hashSeed(value) {
  const str = String(value);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash + char) | 0;
  }
  return hash >>> 0;
}
