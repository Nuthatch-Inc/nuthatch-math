/**
 * Phase unwrapping algorithms for 1D phase data
 *
 * Based on Itoh's method as described in:
 * "Two-Dimensional Phase Unwrapping: Theory, Algorithms, and Software"
 * by Dennis C. Ghiglia and Mark D. Pritt
 */

// Accumulate whole turns. Adding rounded differences instead can move an
// exactly repeating sample away from zero or erase a tiny measured phase.
function unwrapFrom(phase, output, start, end, step) {
  let turns = 0, previous = Number.isFinite(phase[start]) ? phase[start] : NaN;
  for (let i = start + step; i !== end; i += step) {
    const angle = phase[i];
    if (!Number.isFinite(angle)) {
      // Each measured run after a gap has its own unknown turn offset.
      turns = 0;
      output[i] = previous = NaN;
      continue;
    }
    const delta = angle - previous;
    // Antipodal samples have two separately rounded atan2 values.
    // Keep the sign of a measured ±π difference, as in the plot.
    if (delta > Math.PI) turns--;
    else if (delta < -Math.PI) turns++;
    output[i] = turns === 0 ? angle : angle + turns * (2 * Math.PI);
    previous = angle;
  }
}

// A displayed 1D sample or frequency axis starts at zero or is centered on it.
export function displayPhaseAnchor(indices) {
  return indices?.length && indices[0] !== 0 ? Math.floor(indices.length / 2) : 0;
}

export class PhaseUnwrapper1D {
  /**
   * Itoh's method for 1-D phase unwrapping
   *
   * @param {number[]} phase - The wrapped phase array (values in [-π, π])
   * @param {number} startingIndex - Index to start unwrapping from (typically center for DC)
   * @returns {number[]} The unwrapped phase array
   */
  static unwrapItoh(phase, startingIndex = 0) {
    return this.unwrapItohInto(phase, new Array(phase.length), startingIndex);
  }

  /** Write into a distinct, caller-owned channel without difference scratch. */
  static unwrapItohInto(phase, unwrapped, startingIndex = 0) {
    const dimension = phase.length;
    if (unwrapped.length !== dimension || phase === unwrapped) {
      throw new Error('Phase unwrap requires a distinct destination of matching length');
    }
    if (dimension === 0) return unwrapped;
    if (!Number.isInteger(startingIndex) || startingIndex < 0 || startingIndex >= dimension) {
      throw new RangeError('Phase unwrap starting index is outside the signal');
    }
    unwrapped[startingIndex] = Number.isFinite(phase[startingIndex]) ? phase[startingIndex] : NaN;
    unwrapFrom(phase, unwrapped, startingIndex, dimension, 1);
    unwrapFrom(phase, unwrapped, startingIndex, -1, -1);
    return unwrapped;
  }
}
