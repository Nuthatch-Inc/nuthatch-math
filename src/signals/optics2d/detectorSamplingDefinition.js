import { normalizedSinc } from '../sincKernel.js';
import { additionResidual, binary64Units, splitHigh } from '../../math/binaryParts.js';
import { clipMidpoint } from '../operations/softClip.js';

export const DETECTOR_SAMPLE_DEFAULTS = {
  pixelPitch: 1e-5, fillFactor: .9, applyMTF: true, bits: 0, readNoise: 0, seed: 1,
};

export function detectorSampleParameters(params = {}) {
  return Object.fromEntries(Object.entries(DETECTOR_SAMPLE_DEFAULTS).map(([key,value]) => [key, params[key] ?? value]));
}

export function detectorSampleParameterError(params = {}) {
  const p = detectorSampleParameters(params);
  if (!Number.isFinite(p.pixelPitch) || p.pixelPitch <= 0) return 'Pixel pitch must be positive and finite';
  if (!Number.isFinite(p.fillFactor) || p.fillFactor < 0 || p.fillFactor > 1) return 'Active width / pitch must be between 0 and 1';
  if (!Number.isInteger(p.bits) || p.bits < 0 || p.bits > 24) return 'Bit depth must be an integer from 0 (off) through 24';
  if (!Number.isFinite(p.readNoise) || p.readNoise < 0) return 'Read noise must be nonnegative and finite';
  if (!Number.isInteger(p.seed) || p.seed < 0 || p.seed > 0xffffffff) return 'Seed must be an unsigned 32-bit integer';
  if (typeof p.applyMTF !== 'boolean') return 'Apply pixel aperture must be a boolean';
  return null;
}

export function pixelApertureResponse(frequency, width) {
  return Math.abs(normalizedSinc(frequency * width));
}

// A point aperture passes every frequency, even with the switch on.
export function usesDetectorAperture(params) {
  return (params?.applyMTF ?? DETECTOR_SAMPLE_DEFAULTS.applyMTF) &&
    (params?.fillFactor ?? DETECTOR_SAMPLE_DEFAULTS.fillFactor) !== 0;
}

export function pixelApertureMTF(fx, fy, widthX, widthY = widthX) {
  return pixelApertureResponse(fx, widthX) * pixelApertureResponse(fy, widthY);
}

/** q = 2^bits−1 exactly fits the native Float32 integer output through 24 bits. */
export function quantizationRange(bits, min, max) {
  if (!Number.isInteger(bits) || bits < 1 || bits > 24) throw new RangeError('Quantization requires an integer bit depth from 1 through 24');
  if (!Number.isFinite(min) || !Number.isFinite(max) || min > max) throw new RangeError('Quantization requires finite ordered limits');
  // Opposite-sign finite endpoints can have an infinite difference. Halving
  // first preserves the fraction without changing ordinary narrow intervals.
  const scale = Number.isFinite(max - min) ? 1 : 2;
  // Every supported code range has a threshold at its exact midpoint.
  // If that midpoint rounds down, the representable value at the rounded
  // boundary still belongs to the lower code. Retain the sum residual.
  const sum = min + max;
  const midpoint = clipMidpoint(min, max);
  const residual = Number.isFinite(sum)
    ? (sum - 2 * midpoint) + additionResidual(min, max, sum)
    : additionResidual(min / 2, max / 2, midpoint);
  const range = max / scale - min / scale;
  return { levels: 2 ** bits - 1, min: min / scale, range: range || 1, scale,
    low: min, high: max, rangeTail: scale === 1 ? additionResidual(max, -min, range) : 0,
    midpoint, roundUpAtMidpoint: residual <= 0, flat: min === max };
}

// A weight has at most 25 bits. Both halves of a split sample can be
// multiplied by it exactly. Integer weights also preserve subnormal steps.
function productRemainder(value, weight, product) {
  const high = splitHigh(value);
  return (high * weight - product) + (value - high) * weight;
}

function aboveBoundary(value, q, lower) {
  const width = 2 * q.levels, edge = 2 * lower + 1;
  if (edge === q.levels) {
    return value > q.midpoint || (value === q.midpoint && q.roundUpAtMidpoint);
  }
  // Decide (v − a) 2L ≥ (b − a) (2k + 1) for the original samples.
  // Common ramp and half-step images need no per-pixel allocations.
  const distance = value - q.low;
  if (q.scale === 1 && q.range < 2 ** 990) {
    const tail = additionResidual(value, -q.low, distance);
    const left = distance * width, right = q.range * edge;
    if (tail === 0 && q.rangeTail === 0) {
      if (left !== right) return left > right;
      return productRemainder(distance, width, left) >= productRemainder(q.range, edge, right);
    }
    // Often the two leading products cancel exactly, leaving only the
    // parts lost in subtraction. Compare those on the same integer grid.
    if (left === right && productRemainder(distance, width, left) === productRemainder(q.range, edge, right)) {
      const l = tail * width, r = q.rangeTail * edge;
      if (l !== r) return l > r;
      return productRemainder(tail, width, l) >= productRemainder(q.rangeTail, edge, r);
    }
  }
  // Subtracting the minimum can erase a small signed sample, for example
  // −2⁻⁶⁰ at the first two-bit boundary of [−1, 5]. Compare exact units.
  const a = binary64Units(q.low);
  return (binary64Units(value) - a) * BigInt(width) >= (binary64Units(q.high) - a) * BigInt(edge);
}

export function quantizedSample(value, q) {
  if (!Number.isFinite(value)) throw new RangeError('Quantization requires finite samples');
  const scaled = Math.min(1, Math.max(0, (value / q.scale - q.min) / q.range)) * q.levels;
  const lower = Math.floor(scaled);
  // Two subtractions, division and multiplication can straddle a half
  // step only within a few ulps of full scale. At 24 bits this margin
  // is still less than 3e-8 of one code.
  if (q.flat || Math.abs(scaled - lower - .5) > 8 * Number.EPSILON * q.levels) return Math.round(scaled);
  return aboveBoundary(value, q, lower) ? lower + 1 : lower;
}

export function detectorSampleEquation(operand, params = {}, latex = true, formatNumber = String) {
  const number = latex ? formatNumber : String;
  const p = detectorSampleParameters(params);
  const options = `p=${number(p.pixelPitch)}, ${latex ? '\\eta' : 'width/pitch'}=${number(p.fillFactor)}, B=${p.bits}, ${latex ? '\\sigma' : 'noise'}=${number(p.readNoise)}, s=${p.seed}`;
  return latex
    ? `\\operatorname{Detector}_{${options},\\,H=${p.applyMTF ? 'H_{\\mathrm{pix}}' : '1'}}\\!\\left[\\operatorname{Re}\\!\\left(${operand}\\right)\\right]`
    : `Detector(Re(${operand}); ${options}, aperture=${p.applyMTF ? 'on' : 'off'})`;
}
