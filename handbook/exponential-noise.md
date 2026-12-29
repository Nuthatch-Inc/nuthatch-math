# Exponential Noise

<!-- Generated from Chirplet article metadata -->

## Summary

Nonnegative exponential sample amplitudes, with a Mean control that sets the scale rather than the rate. For positive scale, the law models waiting times in a homogeneous Poisson process.

```math
p[n] = \frac{1}{\beta} e^{-n/\beta}\,\mathrm{STEP}[n]
```

## Parameters

- **Mean** ($\beta$) — Mean value (also the scale parameter); variance = β²
- **Seed** ($seed$) — Integer seed for reproducible random sequence

## Properties

- Continuous distribution with nonnegative amplitudes ($n \geq 0$)
- Mean: $\langle n \rangle = \beta$
- Variance: $\sigma^2 = \beta^2$
- Standard deviation: $\sigma = \beta$
- For $\beta\gt0$ and $s,t\geq0$, $P(X\gt s+t \mid X\gt s)=P(X\gt t)$
- Mode: 0 (peak at origin)
- Median: $\beta \ln 2 \approx 0.693\beta$

---

<!-- End generated reference -->

<!-- shared:example -->
## How does a longer mean waiting time change each wait?

Use seed 17 to draw five exponential waiting times with mean 1.
Repeat with mean 2. Each row gives a duration measured from the
previous event.

| Position | Mean 1 | Mean 2 |
| --- | --- | --- |
| 0 | 1.130568 | 2.261137 |
| 1 | 0.214007 | 0.428013 |
| 2 | 0.757971 | 1.515943 |
| 3 | 0.180889 | 0.361779 |
| 4 | 0.091880 | 0.183760 |

The first wait grows from about 1.131 to 2.261. The short second
wait doubles too. At mean 2 the first two events therefore happen
at about 2.261 and $2.261+0.428=2.689$ time units after the start.
The mean controls the duration of a wait. The corresponding event
rate is its reciprocal.
<!-- /shared -->

## Calculate the samples

The parameter `center` gives the mean waiting time. The array indices run from 0 to 4 and label successive waits.

```js
import { generate1D } from '@nuthatch/math/generate1d'

function samples(center) {
  return generate1D({
    type: 'exponential-noise', dimension: 5, zeroCentered: false,
    params: { center, seed: 17 }
  }).real
}

const first = samples(1)
const second = samples(2)
console.table([0, 1, 2, 3, 4].map(x => ({
  Position: x, 'Mean 1': first[x], 'Mean 2': second[x]
})))
```

<!-- shared:density -->
## Probability Density Function

```math
p[n] = \frac{1}{\beta} e^{-n/\beta}\,\mathrm{STEP}[n]
```

Here $\beta\gt0$ is the mean (scale parameter). Alternative parameterization uses rate $\lambda = 1/\beta$:

```math
p[n] = \lambda e^{-\lambda n}\,\mathrm{STEP}[n]
```
<!-- /shared -->

<!-- shared:statistics -->
## Statistical Properties

| Property           | Value                            |
| ------------------ | -------------------------------- |
| Mean               | $\beta$                          |
| Variance           | $\beta^2$                        |
| Standard Deviation | $\beta$                          |
| Mode               | 0                                |
| Median             | $\beta \ln 2 \approx 0.693\beta$ |

## Memoryless Property

Among nondegenerate continuous laws on nonnegative waiting times, the
exponential is the memoryless law. For $s,t\geq0$,

$$
P(X \gt s + t \mid X \gt s) = P(X \gt t)
$$

This makes it ideal for modeling radioactive decay, electronic component lifetimes, and time between arrivals.

## Connection to Poisson Process

If events follow a Poisson process with rate $\lambda$:

- Count in time $t$: $\mathrm{Poisson}(\lambda t)$
- Time between events: exponential with **scale** $1/\lambda$

## Sampling and related distributions

Sampling uses $X=-\beta\ln(1-U)$ for uniform $U\in[0,1)$. A represented
zero draw gives zero; a finite pseudorandom lattice limits how far into the
ideal unbounded tail a sample can reach. The seed gives a reproducible stream.
Changing Mean rescales the same underlying draws.

If $R$ has Rayleigh scale $\sigma\gt0$, then $R^2/(2\sigma^2)$ has exponential
scale one. Conversely, $\sigma\sqrt{2X}$ is Rayleigh when $X$ is unit-scale
exponential.
<!-- /shared -->

<!-- shared:applications -->
## Applications

Inter-arrival times in queueing theory, reliability engineering (constant failure rate), and survival analysis.
<!-- /shared -->

## How to check the calculation

The [exponential generator](../src/signals/generators/noise.js) converts the first
[seeded uniform draw](../src/signals/random.js), $u\approx0.6771503$,
into $-\log(1-u)$. Check the result by applying the inverse expression
$1-e^{-x}$ to the first wait of the mean-1 sequence. The expected
waiting time must be nonnegative. Zero gives a constant zero sequence.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=exponential-noise) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D generators, Exponential Noise)](https://chirplet.xyz/tools/chirplet-audit/#signal1d:exponential-noise). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D generators, Exponential Noise)](https://chirplet.xyz/tools/chirplet-audit/#signal2d:exponential-noise). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
