import { createIntervalChirpPhase } from './certifiedChirpPhase.js';
import { chirpPhaseBits, PolarChirpPrecisionError } from '../radialChirpPeriod.js';

// Start Newton's method above the root using the leading half of the bits.
// The first non-decreasing iterate is the integer floor of the square root.
function integerRoot(value, bits) {
  if (bits < 52) {
    const root = BigInt(Math.floor(Math.sqrt(Number(value))));
    return root * root > value ? root - 1n : root;
  }
  const shift = Math.floor(bits / 4);
  const leading = value >> BigInt(2 * shift);
  let root = (integerRoot(leading, bits - 2 * shift) + 1n) << BigInt(shift);
  for (;;) {
    const next = (root + value / root) >> 1n;
    if (next >= root) return root;
    root = next;
  }
}

export function createCertifiedRadialPhase({ center, width, exponent, maxBits }) {
  const phase = createIntervalChirpPhase({ center, width, exponent });
  return q => {
    const radius = Math.sqrt(q);
    const square = Number.isInteger(radius);
    let precision = chirpPhaseBits(Math.abs(radius - center), width, exponent);
    while (precision <= maxBits) {
      const bits = BigInt(precision);
      const lower = square ? BigInt(radius) << bits
        : integerRoot(BigInt(q) << (2n * bits), Math.floor(Math.log2(q)) + 1 + 2 * precision);
      const reduced = phase(lower, square ? lower : lower + 1n, precision);
      if (reduced !== null) return reduced;
      if (precision === maxBits) break;
      precision = Math.min(maxBits, precision + Math.max(32, Math.ceil(precision / 8)));
    }
    throw new PolarChirpPrecisionError('Could not certify the radial chirp within this grid’s precision budget.');
  };
}
