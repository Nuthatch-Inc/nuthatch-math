import { binary64Units, binary64UnitDivider } from '../../math/binaryParts.js';
import { generatorWidth } from './generatorWidth.js';

export function stairstepParameters(params = {}) {
  const result = {
    amplitude: params.amplitude ?? 1,
    center: params.center ?? 0,
    width: generatorWidth('stairstep', params.width),
  };
  if (!Number.isFinite(result.amplitude) || !Number.isFinite(result.center)) {
    throw new RangeError('Stairstep amplitude and center must be finite numbers.');
  }
  return result;
}

const fromBinary64Units = binary64UnitDivider(1);

// Ambiguous jumps and overflowing intermediates use an exact integer level.
// Scale it before rounding: a tiny height can bring a huge level into range.
export function stairstepValue(x, center, width, amplitude) {
  if (amplitude === 0) return 0;
  const q = (x - center) / width * 0.5 + 0.5;
  const nearest = Math.round(q);
  if (Number.isFinite(q)) {
    if (Math.abs(q - nearest) > 4 * Number.EPSILON * Math.max(1, Math.abs(q))) return amplitude * Math.floor(q);
    const step = (2 * nearest - 1) * width, boundary = center + step;
    if (Math.abs(nearest) < 2 ** 48 && Number.isInteger(width) && Number.isSafeInteger(step) &&
        Number.isInteger(center) && Number.isSafeInteger(boundary)) {
      const level = Math.sign(x - boundary) * Math.sign(width) < 0 ? nearest - 1 : nearest || 0;
      return amplitude * level;
    }
  } else if (!Number.isFinite(x)) {
    return amplitude * Math.floor(q);
  }
  const half = binary64Units(width);
  const numerator = binary64Units(x) - binary64Units(center) + half;
  const denominator = 2n * half;
  let level = numerator / denominator;
  if ((numerator < 0n) !== (denominator < 0n) && numerator % denominator !== 0n) level--;
  const numericLevel = Number(level);
  if (Number.isSafeInteger(numericLevel) || Math.abs(amplitude) === 1) return amplitude * numericLevel;
  return fromBinary64Units(binary64Units(amplitude) * level);
}
