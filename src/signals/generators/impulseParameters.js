import { generatorWidth } from './generatorWidth.js';

export function impulseParameters(params = {}, type = 'delta') {
  const result = { amplitude: params.amplitude ?? 1, center: params.center ?? 0 };
  if (!Number.isFinite(result.amplitude) || !Number.isFinite(result.center)) {
    throw new RangeError('Impulse amplitude and center must be finite.');
  }
  if (!Number.isSafeInteger(Math.round(result.center))) {
    throw new RangeError('Impulse center must round to a safe integer coordinate.');
  }
  if (type !== 'delta') {
    result.width = generatorWidth(type, params.width);
    const c = Math.round(result.center), b = Math.round(result.width);
    if (!Number.isSafeInteger(b) || !Number.isSafeInteger(c-b) || !Number.isSafeInteger(c+b)) {
      throw new RangeError('Impulse spacing and positions must round to safe integers.');
    }
  }
  return result;
}
