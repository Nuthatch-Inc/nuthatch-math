# Gaussian Noise

<!-- Generated from Chirplet article metadata -->

## Summary

Models thermal noise and sensor readout noise. A finite sample histogram approximates the bell-shaped density.

$$
p[n] = \frac{1}{\sqrt{2\pi}\sigma} \exp\left[-\frac{(n - \langle n \rangle)^2}{2\sigma^2}\right]
$$

## Parameters

- **Mean** ($\langle n \rangle$) — Center of the distribution; expected value of samples
- **Std Dev** ($\sigma$) — Standard deviation; controls the spread of values
- **Seed** ($seed$) — Integer seed for reproducible random sequence

## Properties

- Continuous distribution: values can be any real number
- Symmetric about the mean $\langle n \rangle$
- About 68% probability within $\pm 1\sigma$ of mean
- About 95% probability within $\pm 2\sigma$ of mean
- About 99.7% probability within $\pm 3\sigma$ of mean
- Sum of independent Gaussian variables is also Gaussian

---

<!-- End generated reference -->

<!-- shared:example -->
## Can you change the spread without moving the peaks to different samples?

Use seed 17 to generate standard Gaussian samples $Z$, with mean
0 and standard deviation 1. Use that seed again for a Gaussian with
mean 2 and standard deviation 3. Compare each pair of values.

| Position | Standard | Scaled |
| --- | --- | --- |
| 0 | 0.585118 | 3.755354 |
| 1 | -1.015138 | -1.045413 |
| 2 | 0.117781 | 2.353342 |
| 3 | -1.255450 | -1.766351 |
| 4 | -0.265625 | 1.203125 |

Each value in the last column is $2+3Z$. For example, multiply
the first value in the middle column by 3 and add 2. This positive
scale factor preserves the order of the samples. The largest of
these five values stays in the same row. A fresh seed can move it
to a different row.
<!-- /shared -->

## Calculate the samples

Here `center` is the mean and `width` is the standard deviation. The generator also accepts zero standard deviation, which gives a constant sequence.

```js
import { generate1D } from '@nuthatch/math/generate1d'

function samples(center, width) {
  return generate1D({
    type: 'gaussian-noise', dimension: 5, zeroCentered: false,
    params: { center, width, seed: 17 }
  }).real
}

const standard = samples(0, 1)
const scaled = samples(2, 3)
console.table([0, 1, 2, 3, 4].map(x => ({
  Position: x, Standard: standard[x], Scaled: scaled[x]
})))
```

<!-- shared:density -->
## Probability Density Function

$$
p[n] = \frac{1}{\sqrt{2\pi}\sigma} \exp\left[-\frac{(n - \langle n \rangle)^2}{2\sigma^2}\right]
$$

Here $n$ denotes a possible amplitude, $\langle n\rangle=\mu$ is its expected
value and $\sigma\gt0$ is its standard deviation. The second argument in
$\mathcal N(\mu,\sigma^2)$ is the variance. The generator draws a finite
sequence of sample values from this law. The density describes how those
values are distributed.

A standard deviation of zero gives a constant signal at the mean.
This point mass has no continuous density. Negative standard deviations
are invalid. The mean, standard deviation and seed must be finite.
<!-- /shared -->

<!-- shared:distribution -->
## Statistical Properties

| Property           | Value               |
| ------------------ | ------------------- |
| Mean               | $\langle n \rangle$ |
| Variance           | $\sigma^2$          |
| Standard Deviation | $\sigma$            |
| Skewness           | 0 (symmetric)       |

The variance $\sigma^2$ measures the spread of the distribution about its mean: $\sigma^2 = \langle n^2 \rangle - \langle n \rangle^2$.

## Applications

Gaussian noise models thermal noise in electronics, sensor readout noise, and measurement uncertainties. Additive White Gaussian Noise (AWGN) is the standard model in communication theory.

## Complex Gaussian Noise

For complex-valued signals, real and imaginary parts are independent Gaussian samples:

```math
n[x] = n_1[x] + \mathrm{i}\,n_2[x], \quad n_1, n_2 \stackrel{\text{iid}}{\sim} \mathcal{N}(\mu, \sigma^2)
```

Each component has variance $\sigma^2$, so the total complex variance is $E[|n-E[n]|^2]=2\sigma^2$. The expected squared magnitude is $2\mu^2+2\sigma^2$.

The magnitude $|n|$ follows a **Rayleigh distribution** when $\mu=0$ and $\sigma\gt0$:

$$
p(|n|) = \frac{|n|}{\sigma^2} \exp\left(-\frac{|n|^2}{2\sigma^2}\right)
$$
<!-- /shared -->

<!-- shared:magnitude -->
The Rayleigh distribution peaks at $|n| = \sigma$ and has a characteristic asymmetric shape with a longer tail toward larger magnitudes. The mean magnitude is approximately $1.25\sigma$.

When $\mu=0$ and $\sigma\gt0$, the phase $\arg(n)$ is uniformly distributed on $[-\pi, \pi]$.
A nonzero mean shifts both components, so the phase is no longer uniform.
<!-- /shared -->

<!-- shared:sampling -->
## Reproducibility and sampling

Seed selects a deterministic pseudorandom sequence. Mean and Std Dev transform
that same realization, so changing them does not redraw the noise pattern.
The real and imaginary components use separate streams. The generator uses the
polar form of the Box–Muller method to obtain standard-normal samples, then
applies $\mu+\sigma Z$.
<!-- /shared -->

## How to check the calculation

The [Gaussian generator](../src/signals/generators/noise.js) uses the
[polar Box–Muller method](../src/signals/random.js) to draw standard
normal samples. To check the rescaling, subtract 2 from the final
column and divide by 3. This recovers the standard samples up to
rounding. The requested mean and variance describe the distribution.
Even with the correct transformation, five samples need not average 2.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=gaussian-noise) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for illustrations by GPT-6.3 Astra Max on 2026-12-25, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D generators, Gaussian Noise)](https://chirplet.xyz/tools/chirplet-audit/#signal1d:gaussian-noise). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D generators, Gaussian Noise)](https://chirplet.xyz/tools/chirplet-audit/#signal2d:gaussian-noise). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
