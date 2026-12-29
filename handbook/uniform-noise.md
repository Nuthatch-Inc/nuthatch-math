# Uniform Noise

<!-- Generated from Chirplet article metadata -->

## Summary

Pseudorandom samples with constant probability density between mean minus half-width and mean plus half-width. A finite histogram approximates that density.

$$
X\sim\mathcal U(\mu-h,\mu+h),\quad h\ge0
$$

## Parameters

- **Mean** ($\langle n \rangle$) — Center of the distribution range
- **Half-Width** ($h$) — Half-width of the range; values span mean ± h
- **Seed** ($seed$) — Integer seed for reproducible random sequence

## Properties

- Continuous distribution over bounded range
- Equal-length intervals within the support have equal probability
- Symmetric about the mean $\langle n \rangle$
- Variance: $\sigma^2 = h^2/3$
- Standard deviation: $\sigma = h/\sqrt{3}$

---

<!-- End generated reference -->

<!-- shared:example -->
## What changes when you double the half-width?

Generate five uniform samples with mean 2 and seed 17. Compare
half-width 1, which gives a range from 1 to 3, with half-width 2,
which gives a range from 0 to 4.

| Position | Half-width 1 | Half-width 2 |
| --- | --- | --- |
| 0 | 2.354301 | 2.708601 |
| 1 | 1.385314 | 0.770628 |
| 2 | 2.062768 | 2.125536 |
| 3 | 1.330945 | 0.661889 |
| 4 | 1.175570 | 0.351141 |

Measure each sample from the mean. At position 0 the offset from
2 grows from about 0.3543 to 0.7086. At position 1 the offset is
negative and also doubles in magnitude. Doubling the half-width
multiplies the variance by four because the variance measures
squared deviations.
<!-- /shared -->

## Calculate the samples

Here `center` sets the mean and `width` sets the nonnegative half-width. The seed fixes the sequence of draws.

```js
import { generate1D } from '@nuthatch/math/generate1d'

function samples(width) {
  return generate1D({
    type: 'uniform-noise', dimension: 5, zeroCentered: false,
    params: { center: 2, width, seed: 17 }
  }).real
}

const first = samples(1)
const second = samples(2)
console.table([0, 1, 2, 3, 4].map(x => ({
  Position: x, 'Half-width 1': first[x], 'Half-width 2': second[x]
})))
```

<!-- shared:density -->
## Probability Density Function

Easton’s equation 6.184 expresses the density in terms of the full width $|b|$.

```math
p_{\text{Uniform}}[n] = \frac{1}{|b|}\,\mathrm{RECT}\left[\frac{n - \langle n \rangle}{b}\right]
```

The generator uses **half-width** $h=|b|/2$, with nonnegative $h$. For $h\gt0$, the density is $1/(2h)$ on $[\mu-h,\mu+h]$ and zero outside. Endpoint values do not affect interval probabilities. At $h=0$, every sample equals $\mu$: a point mass, for which the density formula with division by $h$ does not apply.

## Statistical Properties

| Property           | Value                         |
| ------------------ | ----------------------------- |
| Mean               | $\langle n \rangle$           |
| Variance           | $h^2/3$                       |
| Standard Deviation | $`h/\sqrt{3} \approx 0.577\,h`$ |
| Range              | $2h$                          |
<!-- /shared -->

<!-- shared:components -->
## Applications

Uniform distributions are the foundation of most random number generators. With rounding to the nearest level, no clipping and an input that varies sufficiently within each quantization step, the quantization error can approximate uniform noise within $\pm\frac{1}{2}$ LSB. A centered, variance-normalized sum of independent, identically distributed uniform samples approaches a standard Gaussian as the number of terms grows.

## Complex Uniform Noise

For complex-valued signals, real and imaginary parts are independent uniform samples:

```math
u[x] = u_1[x] + \mathrm{i}\,u_2[x], \quad u_1, u_2 \stackrel{\text{iid}}{\sim} \mathcal{U}(\mu - h, \mu + h)
```

Both components use the same mean and half-width. At $\mu=0$, their joint support is a square, not a disk: magnitude is bounded by $\sqrt{2}h$ and is neither uniform nor Rayleigh. The expected squared magnitude is $2\mu^2+2h^2/3$. This is not the same as assigning a uniform magnitude and a uniform phase.

## Reproducibility and sampling

Seed selects a deterministic pseudorandom sequence. With the same seed and
sample count, changing Mean or Half-Width shifts or scales that same realization;
it does not draw a new pattern. Changing the coordinate origin does not reshuffle
the samples. Increasing the sample count retains the preceding sequence prefix.
Complex samples use separate streams for the real and imaginary components.

The finite digital generator uses a discrete approximation to a continuous
uniform distribution. Finite histograms fluctuate around the flat density; the
sample mean and variance need not equal their theoretical values exactly.
Seed numbers are converted to unsigned
32-bit values, so seeds separated by $2^{32}$ select the same stream.
<!-- /shared -->

## How to check the calculation

The [uniform generator](../src/signals/generators/noise.js) maps a [uniform draw](../src/signals/random.js)
$u$ in $[0,1)$ to $\mu+h(2u-1)$. The first draw is about
0.6771503. Substitute this value with both half-widths to check the
first row. The finite sequence contains only five of the possible
amplitudes, so its histogram need not look flat.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=uniform-noise) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D generators, Uniform Noise)](https://chirplet.xyz/tools/chirplet-audit/#signal1d:uniform-noise). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D generators, Uniform Noise)](https://chirplet.xyz/tools/chirplet-audit/#signal2d:uniform-noise). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
