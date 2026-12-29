import { compactWaveletOrder } from './compactWaveletSamples.js';
import { generatorWidth } from './generatorWidth.js';

export function compactWaveletParameters(params = {}, type) {
  const result = {
    amplitude: params.amplitude ?? 1,
    center: params.center ?? 0,
    width: generatorWidth(type, params.width),
    order: compactWaveletOrder(params.order ?? 2, type === 'symlet-wavelet' ? 2 : 1),
  };
  if (!Number.isFinite(result.amplitude) || !Number.isFinite(result.center)) {
    throw new RangeError('Compact wavelet amplitude and center must be finite numbers.');
  }
  return result;
}
