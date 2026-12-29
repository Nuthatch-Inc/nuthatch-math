import { generatorWidth } from './generatorWidth.js';

export function shannonParameters(params = {}) {
  const result = {
    amplitude: params.amplitude ?? 1,
    center: params.center ?? 0,
    width: generatorWidth('shannon-wavelet', params.width),
    bandwidth: params.bandwidth ?? 1,
    frequency: params.frequency ?? 1,
  };
  if (!Object.values(result).every(Number.isFinite) || result.bandwidth <= 0) {
    throw new RangeError('Shannon parameters must be finite and bandwidth must be positive.');
  }
  return result;
}
