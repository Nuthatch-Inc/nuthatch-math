# Binomial Noise

<!-- Generated from Chirplet article metadata -->

## Summary

Discrete distribution counting successes in N independent trials; produces integer values from 0 to N. Approaches Gaussian when expected successes and failures are both large; reduces to Bernoulli when N=1.

$$
P_n = \binom{N}{n} p^n (1-p)^{N-n}
$$

## Parameters

- **Mean** ($\langle n \rangle$) — Expected number of successes; μ = Np
- **Trials** ($N$) — Number of independent Bernoulli trials
- **Seed** ($seed$) — Integer seed for reproducible random sequence

## Properties

- Discrete distribution: integer values from 0 to $N$
- Mean: $\langle n \rangle = Np$
- Variance: $\sigma^2 = Np(1-p)$
- Symmetric when $p = 0.5$
- Approaches Gaussian when $Np$ and $N(1-p)$ are both large
- Reduces to Bernoulli when $N = 1$

---

<!-- End generated reference -->

<!-- shared:example -->
## Which counts change when the success probability doubles?

Each sample counts successes in four independent trials. With mean
1, each trial succeeds with probability $1/4$. With mean 2 the probability
is $1/2$. Use seed 17 for both sequences so the four random numbers
at each position stay fixed.

| Position | Mean 1 | Mean 2 |
| --- | --- | --- |
| 0 | 2 | 2 |
| 1 | 1 | 2 |
| 2 | 0 | 2 |
| 3 | 2 | 2 |
| 4 | 0 | 2 |

At position 0 the draws are about 0.677, 0.193, 0.531 and 0.165.
Two fall below 0.25. Raising the threshold to 0.5 adds no successes
there. At position 1 the draws are about 0.088, 0.761, 0.282 and
0.546. The third now succeeds, raising the count from 1 to 2.
<!-- /shared -->

## Calculate the samples

The parameter `center` sets the expected number of successes. It can range from zero to the number of trials.

```js
import { generate1D } from '@nuthatch/math/generate1d'

function samples(center) {
  return generate1D({
    type: 'binomial-noise', dimension: 5, zeroCentered: false,
    params: { trials: 4, center, seed: 17 }
  }).real
}

const first = samples(1)
const second = samples(2)
console.table([0, 1, 2, 3, 4].map(x => ({
  Position: x, 'Mean 1': first[x], 'Mean 2': second[x]
})))
```

<!-- shared:distribution -->
## Probability Mass Function

For $N$ independent trials with success probability $p$, the probability of exactly $n$ successes is given by Easton’s equation 6.176.

```math
P_n = \binom{N}{n} p^n (1-p)^{N-n} = \frac{N!}{n!(N-n)!}\,p^n(1-p)^{N-n}
```

where $`n \in \{0, 1, \ldots, N\}`$ is the number of successes. The probabilities
sum to one by the binomial theorem: $(p+(1-p))^N=1$. The plotted signal contains
counts drawn from this law, not the probability mass function itself.

## Statistical Properties

The mean and variance follow from adding the means and variances of independent trials (Easton, equations 6.177–6.178).

| Property           | Value            |
| ------------------ | ---------------- |
| Mean               | $Np$             |
| Variance           | $Np(1-p)$        |
| Standard Deviation | $\sqrt{Np(1-p)}$ |

The implementation uses mean $\langle n \rangle$ and $N$, with $p = \langle n \rangle / N$.
<!-- /shared -->

<!-- shared:limits -->
## Limiting Cases

- **Bernoulli**: $N = 1$ gives a single binary trial
- **Poisson**: Large $N$, small $p$, with $Np = \lambda$ fixed
- **Gaussian**: When both $Np$ and $N(1-p)$ are large, the distribution approaches $\mathcal{N}(Np, Np(1-p))$
<!-- /shared -->

<!-- shared:samples -->
## Interpreting a realization

The mean and variance above describe the probability law. A finite realization
will generally have a different sample mean and variance. A fixed seed reproduces
the same realization; it is not a guarantee of exact proportions or perfect
randomness.
<!-- /shared -->

## How to check the calculation

The [binomial generator](../src/signals/generators/noise.js) uses [direct trials](../src/signals/random.js)
for at most 20 trials per sample. Above 20 it uses a
[cumulative probability table](../src/signals/discreteNoiseSampling.js).
As a distribution check, the probability of zero successes falls from
$(3/4)^4=81/256$ to $(1/2)^4=1/16$. Five counts are too few to
estimate those probabilities reliably.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=binomial-noise) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D generators, Binomial Noise)](https://chirplet.xyz/tools/chirplet-audit/#signal1d:binomial-noise). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D generators, Binomial Noise)](https://chirplet.xyz/tools/chirplet-audit/#signal2d:binomial-noise). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
