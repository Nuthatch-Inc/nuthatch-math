/**
 * Filter shape utilities for lowpass, highpass, and bandpass filters
 *
 * Supported shapes:
 * - rectangular: Hard cutoff (ideal brick-wall filter)
 * - gaussian: Smooth Gaussian roll-off (supergaussian when order > 1)
 * - butterworth: Maximally flat passband, steeper roll-off with higher order
 * - cosine: Raised cosine roll-off (smooth transition, steeper with higher order)
 *
 * The `order` parameter affects all smooth shapes:
 * - Gaussian: Higher order = flatter top, sharper roll-off (supergaussian)
 * - Butterworth: Higher order = steeper roll-off
 * - Cosine: Higher order = sharper transition (raised cosine^n)
 */

export const FILTER_SHAPES = {
  RECTANGULAR: 'rectangular',
  GAUSSIAN: 'gaussian',
  BUTTERWORTH: 'butterworth',
  COSINE: 'cosine',
};

// Simple string array for select options (used by ParameterEditor)
export const FILTER_SHAPE_OPTIONS = ['rectangular', 'gaussian', 'butterworth', 'cosine'];

// Evaluate 1/sqrt(1+(numerator/denominator)^(2n)) without overflowing
// an intermediate power when the attenuated gain is still representable.
function butterworthRatioGain(numerator, denominator, order) {
  if (numerator > denominator) {
    const inversePower = Math.pow(denominator / numerator, order);
    return inversePower / Math.hypot(1, inversePower);
  }
  return 1 / Math.hypot(1, Math.pow(numerator / denominator, order));
}

// Measure the taper from its zero-gain endpoint. The customary
// (1 + cos(angle)) / 2 loses a small positive gain near the stopband.
function cosineLowpassGain(offset, rolloff, order) {
  const half = rolloff / 2;
  if (offset <= -half) return 1;
  if (offset >= half) return 0;
  const angle = (Math.PI / 2) * ((half - offset) / rolloff);
  return Math.pow(Math.sin(angle), 2 * order);
}

/**
 * Compute lowpass filter transfer function value at a given frequency
 *
 * @param {number} freqBin - Absolute frequency in the same units as the cutoffs and rolloff
 * @param {number} cutoffBin - Cutoff frequency
 * @param {string} shape - Filter shape type
 * @param {number} rolloff - Transition width for Gaussian and cosine shapes
 * @param {number} order - Filter order (affects all shapes except rectangular)
 * @returns {number} Transfer function value (0 to 1)
 */
export function lowpassTransfer(freqBin, cutoffBin, shape, rolloff = 8, order = 2) {
  switch (shape) {
    case FILTER_SHAPES.RECTANGULAR:
      return freqBin <= cutoffBin ? 1 : 0;

    case FILTER_SHAPES.GAUSSIAN: {
      // Supergaussian: H(f) = exp(-((f - fc) / σ)^(2n)) for f > fc, else 1
      // Higher order = flatter top, sharper roll-off
      if (freqBin <= cutoffBin) return 1;
      const sigma = rolloff / 2; // Roll-off width controls sigma
      if (sigma === 0) return 0;
      const normalized = (freqBin - cutoffBin) / sigma;
      return Math.exp(-Math.pow(Math.abs(normalized), 2 * order));
    }

    case FILTER_SHAPES.BUTTERWORTH: {
      // Butterworth: H(f) = 1 / sqrt(1 + (f/fc)^(2n))
      if (cutoffBin === 0) return freqBin === 0 ? 1 : 0;
      return butterworthRatioGain(freqBin, cutoffBin, order);
    }

    case FILTER_SHAPES.COSINE:
      return cosineLowpassGain(freqBin - cutoffBin, rolloff, order);

    default:
      return freqBin <= cutoffBin ? 1 : 0;
  }
}

/**
 * Compute highpass filter transfer function value at a given frequency
 *
 * @param {number} freqBin - Absolute frequency in the same units as the cutoffs and rolloff
 * @param {number} cutoffBin - Cutoff frequency
 * @param {string} shape - Filter shape type
 * @param {number} rolloff - Transition width for Gaussian and cosine shapes
 * @param {number} order - Filter order (affects all shapes except rectangular)
 * @returns {number} Transfer function value (0 to 1)
 */
export function highpassTransfer(freqBin, cutoffBin, shape, rolloff = 8, order = 2) {
  if (shape === FILTER_SHAPES.BUTTERWORTH) {
    // Standard magnitude response: power-complementary to the lowpass.
    // At cutoff=0 keep the DC-blocking convention, passing every nonzero bin.
    if (freqBin === 0) return 0;
    return butterworthRatioGain(cutoffBin, freqBin, order);
  }
  const offset = freqBin - cutoffBin;
  if (shape === FILTER_SHAPES.GAUSSIAN) {
    if (offset <= 0) return 0;
    if (rolloff === 0) return 1;
    return -Math.expm1(-Math.pow(offset / (rolloff / 2), 2 * order));
  }
  if (shape === FILTER_SHAPES.COSINE) {
    const half = rolloff / 2;
    if (offset <= -half) return 0;
    if (offset >= half) return 1;
    // 1 - (1 - sin²(angle))^order, including tiny and fractional gains.
    const angle = (Math.PI / 2) * ((offset + half) / rolloff);
    const rise = Math.sin(angle) ** 2;
    return order === 1 ? rise : -Math.expm1(order * Math.log1p(-rise));
  }
  return freqBin > cutoffBin ? 1 : 0;
}

/**
 * Compute bandpass filter transfer function value at a given frequency
 *
 * @param {number} freqBin - Absolute frequency in the same units as the cutoffs and rolloff
 * @param {number} lowBin - Low cutoff frequency
 * @param {number} highBin - High cutoff frequency
 * @param {string} shape - Filter shape type
 * @param {number} rolloff - Transition width for Gaussian and cosine shapes
 * @param {number} order - Filter order (affects all shapes except rectangular)
 * @returns {number} Transfer function value (0 to 1)
 */
export function bandpassTransfer(freqBin, lowBin, highBin, shape, rolloff = 8, order = 2) {
  switch (shape) {
    case FILTER_SHAPES.RECTANGULAR:
      return (freqBin >= lowBin && freqBin <= highBin) ? 1 : 0;

    case FILTER_SHAPES.GAUSSIAN: {
      // Supergaussian roll-off at both edges
      const sigma = rolloff / 2;
      if (sigma === 0) {
        return (freqBin >= lowBin && freqBin <= highBin) ? 1 : 0;
      }
      let value = 1;

      // High-pass roll-off at low cutoff
      if (freqBin < lowBin) {
        const normalizedLow = (lowBin - freqBin) / sigma;
        value *= Math.exp(-Math.pow(Math.abs(normalizedLow), 2 * order));
      }

      // Low-pass roll-off at high cutoff
      if (freqBin > highBin) {
        const normalizedHigh = (freqBin - highBin) / sigma;
        value *= Math.exp(-Math.pow(Math.abs(normalizedHigh), 2 * order));
      }

      return value;
    }

    case FILTER_SHAPES.BUTTERWORTH: {
      // Lowpass-to-bandpass transform, with geometric center sqrt(low*high).
      // These degenerate sampled-mask conventions avoid undefined 0/0 ratios.
      if (lowBin === 0 && highBin === 0) return 0;
      if (lowBin === 0) return lowpassTransfer(freqBin, highBin, shape, rolloff, order);
      const bandwidth = highBin - lowBin;
      if (bandwidth === 0) return freqBin === lowBin ? 1 : 0;
      if (freqBin === 0) return 0;
      // q² − ab = q(q − a) + a(q − b). Subtract the nearby frequencies
      // first. Rounding q² and ab independently can erase a narrow band or
      // change the gain at either edge, where the ratio must be exactly 1.
      const numerator = freqBin * (freqBin - lowBin) + lowBin * (freqBin - highBin);
      return butterworthRatioGain(Math.abs(numerator), bandwidth * freqBin, order);
    }

    case FILTER_SHAPES.COSINE:
      return cosineLowpassGain(lowBin - freqBin, rolloff, order)
        * cosineLowpassGain(freqBin - highBin, rolloff, order);

    default:
      return (freqBin >= lowBin && freqBin <= highBin) ? 1 : 0;
  }
}

/**
 * Get default rolloff for a given signal dimension
 * @param {number} dimension - Signal length
 * @returns {number} Default rolloff in bins
 */
export function getDefaultRolloff(dimension) {
  // Default to ~3% of the sample rate (6% of Nyquist).
  return Math.max(4, Math.round(dimension * 0.03));
}

/**
 * Shape parameter metadata for filter operations
 */
export const SHAPE_PARAM_METADATA = {
  name: 'shape',
  type: 'select',
  default: 'rectangular',
  options: FILTER_SHAPE_OPTIONS,
};

// A stored value outside the accepted range still blocks the calculation.
// Keep its field available for repair even when the current shape ignores it.
function needsCorrection({ min, max }, value) {
  return value !== undefined && (!Number.isFinite(value) || value < min || value > max);
}

export const ROLLOFF_PARAM_METADATA = {
  name: 'rolloff',
  type: 'number',
  default: 0.03,
  min: 0.005,
  max: 0.25,
  step: 0.005,
  description: 'Transition width',
  visibleWhen: ({ shape, rolloff }) => shape === FILTER_SHAPES.COSINE ||
    shape === FILTER_SHAPES.GAUSSIAN || needsCorrection(ROLLOFF_PARAM_METADATA, rolloff),
};

export const ORDER_PARAM_METADATA = {
  name: 'order',
  type: 'number',
  default: 2,
  min: 1,
  max: 10,
  step: 1,
  description: 'Filter steepness',
  visibleWhen: ({ shape = SHAPE_PARAM_METADATA.default, order }) =>
    shape !== FILTER_SHAPES.RECTANGULAR || needsCorrection(ORDER_PARAM_METADATA, order),
};

/** Accept absolute bins, radial bin distances or normalized plot coordinates.
 * Compare in the units of the controls. For instance 29/100 equals the
 * entered 0.29, but 0.29 × 100 rounds below bin 29. */
export function createFilterResponse(kind, params, dimension = 1) {
  const { shape, order, rolloff } = params;
  if (kind === 'bandpass') {
    const { lowCutoff, highCutoff } = params;
    return bin => bandpassTransfer(bin / dimension, lowCutoff, highCutoff, shape, rolloff, order);
  }
  const { cutoff } = params;
  const transfer = kind === 'lowpass' ? lowpassTransfer : highpassTransfer;
  return bin => transfer(bin / dimension, cutoff, shape, rolloff, order);
}
