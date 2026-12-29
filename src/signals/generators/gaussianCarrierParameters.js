import { generatorWidth } from './generatorWidth.js';

/** Gaussian-windowed carriers use angular frequency independent of width. */
export function gaussianCarrierParameters(params = {}, type) {
  const result = {
    amplitude: params.amplitude ?? 1,
    center: params.center ?? 0,
    width: generatorWidth(type, params.width),
    frequency: params.frequency ?? 5,
    ...(type === 'gabor-wavelet' ? { phase: params.phase ?? 0 } : {}),
  };
  if (!Object.values(result).every(Number.isFinite)) {
    throw new RangeError('Gaussian carrier parameters must be finite numbers.');
  }
  return result;
}
