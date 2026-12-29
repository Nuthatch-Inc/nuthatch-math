import { gaussianDerivativeOrder } from './gaussianDerivativeConstants.js';
import { generatorWidth } from './generatorWidth.js';

export function gaussianDerivativeParameters(params = {}) {
  const result = {
    amplitude: params.amplitude ?? 1,
    center: params.center ?? 0,
    width: generatorWidth('gaussian-derivative-wavelet', params.width),
    order: gaussianDerivativeOrder(params.order ?? 1),
  };
  if (!Number.isFinite(result.amplitude) || !Number.isFinite(result.center)) {
    throw new RangeError('Gaussian derivative amplitude and center must be finite numbers.');
  }
  return result;
}
