# Poisson Noise

<!-- Generated from Chirplet article metadata -->

## Summary

Discrete distribution for counting random events; produces integer values with mean and variance both equal to λ. Models photon counting, radioactive decay, and rare event occurrences.

```math
P_n = \frac{\lambda^n}{n!}\,e^{-\lambda}
```

## Parameters

- **Mean (λ)** ($\lambda$) — Expected count in the chosen interval; both the mean and variance
- **Seed** ($seed$) — Integer seed for reproducible random sequence

## Properties

- Discrete distribution: non-negative integers only ($n = 0, 1, 2, \ldots$)
- Mean $= \lambda$
- Variance $= \lambda$
- Standard deviation $= \sqrt{\lambda}$
- Approximately Gaussian for large $\lambda$, with mean and variance $\lambda$; tail accuracy depends on the use

---

<!-- End generated reference -->

<!-- shared:example -->
## Can a counter with mean 2 record no events?

Count arrivals during eight equal intervals. Use an expected count
of 2 per interval and seed 17. A sample records every arrival in its
interval, so it can take any nonnegative integer value.

| Position | Count |
| --- | --- |
| 0 | 1 |
| 1 | 1 |
| 2 | 0 |
| 3 | 2 |
| 4 | 3 |
| 5 | 1 |
| 6 | 3 |
| 7 | 4 |

Interval 2 is empty and interval 7 contains four events. With
mean 2 the probability of an empty interval is $e^{-2}\approx0.1353$.
The expected number of empty intervals among eight is about 1.083.
Here the total count is 15 and the sample average is $15/8=1.875$.
<!-- /shared -->

## Calculate the samples

With `zeroCentered: false`, the 8 sample positions run from 0 to 7. Each position equals its array index. The parameter `center` gives the expected count. A mean of zero gives all zeros.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'poisson-noise', dimension: 8, zeroCentered: false,
  params: { center: 2, seed: 17 }
})

console.table([0, 1, 2, 3, 4, 5, 6, 7].map(x => ({
  Position: x, 'Count': real[x]
})))
```

<!-- shared:distribution -->
## Probability Mass Function

Easton’s equation 6.183 gives the probability of observing exactly $n$ events.

```math
P_n = \frac{\lambda^n}{n!}\,e^{-\lambda}
```

where $n = 0, 1, 2, \ldots$ and $\lambda$ is the expected count. The probabilities
sum to one because $e^{-\lambda}\sum_{n=0}^\infty\lambda^n/n!=1$. The plotted
signal contains sampled counts, not the probability mass function.
<!-- /shared -->

<!-- shared:statistics -->
## Statistical Properties

The mean, variance, and third central moment are all identically $\lambda$:

| Property           | Value            |
| ------------------ | ---------------- |
| Mean               | $\lambda$        |
| Variance           | $\lambda$        |
| Standard Deviation | $\sqrt{\lambda}$ |

Equality of mean and variance is characteristic of Poisson counts, but is not
by itself sufficient to identify a Poisson distribution. For example, equally
likely values 0 and 2 also have mean and variance 1.

## Applications

For Poisson photon counts, the ratio of expected count to its standard deviation is $\lambda/\sqrt{\lambda}=\sqrt{\lambda}$ when $\lambda\gt0$. Also models radioactive decay, customer arrivals, and rare events occurring at a constant rate.

## Relationship to Binomial

Poisson is the limit of Binomial$`(N, p)`$ as $N \to \infty$ and $p \to 0$ with $Np = \lambda$ fixed.
<!-- /shared -->

<!-- shared:samples -->
## Interpreting a realization

Finite sample means and variances fluctuate around their theoretical values.
For positive noninteger $\lambda$, the most probable count is
$\lfloor\lambda\rfloor$. For a positive integer $\lambda$, both $\lambda-1$
and $\lambda$ are modes: adjacent probabilities obey
$P_{n+1}/P_n=\lambda/(n+1)$.
<!-- /shared -->

## How to check the calculation

For this mean the [Poisson generator](../src/signals/generators/noise.js) uses the
[product method](../src/signals/random.js). Multiply successive
uniform draws until the product is at most $e^{-2}$. The count is
the number of factors before the last draw. The first two draws,
about 0.67715 and 0.19266, give a product near 0.13046. That explains
the first count of 1. Means of 30 and above use a
[probability table](../src/signals/discreteNoiseSampling.js).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=poisson-noise) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D generators, Poisson Noise)](https://chirplet.xyz/tools/chirplet-audit/#signal1d:poisson-noise). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D generators, Poisson Noise)](https://chirplet.xyz/tools/chirplet-audit/#signal2d:poisson-noise). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
