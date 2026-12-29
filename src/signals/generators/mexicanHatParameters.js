import { generatorWidth } from './generatorWidth.js';

/** Horizontal scale, with unit-energy mother wavelet at A=1, width=1. */
export function mexicanHatParameters(params = {}) {
  const result = { amplitude: params.amplitude ?? 1, center: params.center ?? 0,
    width: generatorWidth('mexican-hat-wavelet', params.width) };
  for (const [name, value] of Object.entries(result)) {
    if (!Number.isFinite(value)) throw new RangeError(`Mexican Hat ${name} must be finite.`);
  }
  return result;
}
