import { additionResidual } from '../../math/binaryParts.js';
import { generatorWidth } from './generatorWidth.js';

export function haarParameters(params = {}) {
  const result = { amplitude: params.amplitude ?? 1, center: params.center ?? 0,
    width: generatorWidth('haar-wavelet', params.width) };
  if (!Object.values(result).every(Number.isFinite)) throw new RangeError('Haar parameters must be finite.');
  return result;
}

const bits = new DataView(new ArrayBuffer(8));

// For a half-open interval, x < edge is equivalent to x < the first
// representable coordinate at or above the exact edge.
function upperBoundary(sum, aboveSum, float32) {
  const rounded = float32 ? Math.fround(sum) : sum;
  if (rounded > sum || (rounded === sum && !aboveSum)) return rounded;
  if (float32) {
    bits.setFloat32(0, rounded || 0);
    bits.setUint32(0, bits.getUint32(0) + (rounded < 0 ? -1 : 1));
    return bits.getFloat32(0);
  }
  bits.setFloat64(0, rounded || 0);
  bits.setBigUint64(0, bits.getBigUint64(0) + (rounded < 0 ? -1n : 1n));
  return bits.getFloat64(0);
}

export function haarBoundaries(center, width, float32 = false) {
  const half = width / 2;
  const midpoint = center + half;
  const end = center + width;
  const low = additionResidual(center, half, midpoint);
  // Halving a subnormal can itself round down by half a minimum unit.
  const aboveMidpoint = low > 0 || (low === 0 && width > 2 * half);
  return {
    start: upperBoundary(center, false, float32),
    midpoint: upperBoundary(midpoint, aboveMidpoint, float32),
    end: upperBoundary(end, additionResidual(center, width, end) > 0, float32),
  };
}
