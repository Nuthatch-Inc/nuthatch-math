import { generatorWidth } from './generatorWidth.js';

/** Common domain of the compact windows; Hann also has a real shape exponent. */
export function windowParameters(params = {}, type) {
  const result = {
    amplitude: params.amplitude ?? 1,
    center: params.center ?? 0,
    width: generatorWidth(type, params.width),
  };
  if (!Number.isFinite(result.amplitude) || !Number.isFinite(result.center)) {
    throw new RangeError(`${type} amplitude and center must be finite numbers.`);
  }
  if (type === 'hann-window') {
    result.exponent = params.exponent ?? 2;
    if (!Number.isFinite(result.exponent) || result.exponent < 1 || result.exponent > 10) {
      throw new RangeError('Hann exponent must be between 1 and 10.');
    }
  }
  return result;
}
