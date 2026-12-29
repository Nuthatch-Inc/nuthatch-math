// Inverse-CDF sampling for the bounded parameter ranges used by noise editors.
// PMF ratios avoid factorial overflow. Start at the mode so neither tail's
// underflow destroys the central probabilities (notably Poisson at lambda > 745).
// PMFs: https://www.itl.nist.gov/div898/handbook/eda/section3/eda366i.htm
//       https://www.itl.nist.gov/div898/handbook/eda/section3/eda366j.htm

function inverseCdf(weights) {
  let sum = 0;
  for (let i = 0; i < weights.length; i++) {
    sum += weights[i];
    weights[i] = sum;
  }
  for (let i = 0; i < weights.length; i++) weights[i] /= sum;
  weights[weights.length - 1] = 1;
  // Index the inverse CDF at exact binary fractions. Every draw in a bin
  // lies between its two inverse values, even if the CDF has flat tails.
  // The final comparison still uses the original double-precision CDF.
  const bins = 1024, last = weights.length - 1;
  const boundaries = new Uint32Array(bins + 1);
  let k = 0;
  for (let i = 0; i < bins; i++) {
    while (k < last && weights[k] <= i / bins) k++;
    boundaries[i] = k;
  }
  boundaries[bins] = last;
  return u => {
    if (u < 0) return 0;
    if (!(u < 1)) return last;
    const bin = Math.floor(u * bins);
    let low = boundaries[bin], high = boundaries[bin + 1];
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (u < weights[middle]) high = middle;
      else low = middle + 1;
    }
    return low;
  };
}

export function validateBinomialParameters(n, p) {
  if (!Number.isSafeInteger(n) || n < 0 || !Number.isFinite(p) || p < 0 || p > 1) {
    throw new RangeError('Binomial requires a nonnegative integer trial count and probability in [0, 1].');
  }
}

export function createBinomialSampler(n, p) {
  validateBinomialParameters(n, p);
  if (p === 0 || n === 0) return () => 0;
  if (p === 1) return () => n;
  const mode = Math.min(n, Math.floor((n + 1) * p));
  const weights = new Float64Array(n + 1);
  weights[mode] = 1;
  const q = 1 - p;
  for (let k = mode; k > 0; k--) weights[k - 1] = weights[k] * k * q / ((n - k + 1) * p);
  for (let k = mode; k < n; k++) weights[k + 1] = weights[k] * (n - k) * p / ((k + 1) * q);
  return inverseCdf(weights);
}

export function validatePoissonMean(lambda) {
  if (!Number.isFinite(lambda) || lambda < 0) throw new RangeError('Poisson requires a finite nonnegative mean.');
}

export function createPoissonSampler(lambda) {
  validatePoissonMean(lambda);
  if (lambda === 0) return () => 0;
  const mode = Math.floor(lambda);
  const weights = new Array(mode + 1);
  weights[mode] = 1;
  let sum = 1;
  for (let k = mode; k > 0; k--) {
    weights[k - 1] = weights[k] * k / lambda;
    sum += weights[k - 1];
  }
  let term = 1, k = mode;
  for (;;) {
    term *= lambda / ++k;
    weights.push(term);
    sum += term;
    // Subsequent ratios decrease. Bound the entire remaining tail by a
    // geometric series, and stop only below double-precision roundoff.
    const ratio = lambda / (k + 1);
    if (term * ratio / (1 - ratio) <= sum * Number.EPSILON / 4) break;
  }
  return inverseCdf(Float64Array.from(weights));
}
