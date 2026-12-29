/** Mean/trial authoring form of Binomial(N,p), with p = mean/N. */
export function binomialNoiseParameters(params = {}) {
  const result = { center: params.center ?? .5, trials: params.trials ?? 1, seed: params.seed ?? 1 };
  if (!Number.isSafeInteger(result.trials) || result.trials < 1) {
    throw new RangeError('Binomial Trials must be a positive integer.');
  }
  if (!Number.isFinite(result.center) || result.center < 0 || result.center > result.trials) {
    throw new RangeError('Binomial Mean must be between zero and Trials.');
  }
  if (!Number.isFinite(result.seed)) throw new RangeError('Noise seed must be finite.');
  return result;
}

/** UI edits keep the dependent Mean valid in the same state update. Lowering
 * Trials retains Mean unless it would exceed the new number of trials. Saved
 * invalid models are rejected above, rather than silently changing their law. */
export function updateBinomialNoiseParameters(previous, name, value, startingMean) {
  const params = { ...previous, [name]: value };
  // Every preview must be legal. A short prefix during a single edit of
  // Trials must not permanently reduce the mean of the completed entry.
  if (name === 'trials' && startingMean !== undefined) params.center = startingMean;
  if (name === 'center' || name === 'trials') {
    const trials = params.trials ?? 1;
    params.center = Math.max(0, Math.min(trials, params.center ?? .5));
  }
  return params;
}

export function binomialMeanMetadata(metadata, trials = 1, center = .5) {
  return metadata.map(param => {
    if (param.name === 'center') return { ...param, max: trials };
    if (param.name === 'trials') return { ...param, binomialMean: center };
    return param;
  });
}
