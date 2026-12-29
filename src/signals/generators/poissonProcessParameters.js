/** Rate counts events per unit interval; output samples record occupancy. */
export function poissonProcessParameters(params = {}) {
  const result = {
    amplitude: params.amplitude ?? 1,
    rate: params.rate ?? params.center ?? .1,
    seed: params.seed ?? 1,
  };
  for (const [name, value] of Object.entries(result)) {
    if (!Number.isFinite(value)) throw new RangeError(`Poisson process ${name} must be finite.`);
  }
  if (result.rate < 0) throw new RangeError('Poisson process rate must be nonnegative.');
  return result;
}
