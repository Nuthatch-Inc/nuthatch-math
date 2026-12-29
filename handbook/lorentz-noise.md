# Lorentz (Cauchy) Noise

<!-- Generated from Chirplet article metadata -->

## Summary

Random samples from a Cauchy distribution, controlled by its location and scale. Positive scale gives heavy tails and no finite mean or variance.

$$
p[n] = \frac{1}{\pi\gamma\left[1 + \left(\frac{n - x_0}{\gamma}\right)^2\right]}
$$

## Parameters

- **Center** ($x_0$) — Location parameter; median of the distribution
- **Scale (γ)** ($\gamma$) — Nonnegative scale; for positive scale, HWHM = γ and FWHM = 2γ
- **Seed** ($seed$) — Integer seed for reproducible random sequence

## Properties

- Continuous distribution: any real value, including extreme outliers
- Heavy tails: extreme values much more likely than Gaussian
- For positive scale, mean and variance are **undefined** (integrals diverge)
- Median = Mode = $x_0$
- Symmetric about center
- For positive scale, FWHM (full width at half maximum) = $2\gamma$

---

<!-- End generated reference -->

<!-- shared:example -->
## Why can a small change in probability give a large change in amplitude?

Draw Cauchy noise with location 0, scale 1 and seed 17. Compare
the uniform probabilities $u$ with the corresponding samples
$\tan[\pi(u-1/2)]$. The location is the median of the distribution.

| Position | Probability | Amplitude |
| --- | --- | --- |
| 0 | 0.677150 | 0.622132 |
| 1 | 0.192657 | -1.445356 |
| 2 | 0.531384 | 0.098916 |
| 3 | 0.165472 | -1.747158 |
| 4 | 0.087785 | -3.533612 |

The probability near 0.531 gives a sample near zero. At the
other end of this table, a probability near 0.088 gives a sample
below $-3$. As $u$ approaches zero the tangent approaches a vertical
asymptote. Even a few extreme values can move a sample average far
from the median. The ideal Cauchy law has no finite mean.
<!-- /shared -->

## Calculate the samples

Use the same seed for the uniform and Cauchy samples. In the Cauchy generator `center` gives the location and `width` gives the scale.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const grid = { dimension: 5, zeroCentered: false }
const u = generate1D({
  ...grid, type: 'uniform-noise', params: { center: 0.5, width: 0.5, seed: 17 }
}).real
const x = generate1D({
  ...grid, type: 'lorentz-noise', params: { center: 0, width: 1, seed: 17 }
}).real
console.table([0, 1, 2, 3, 4].map(i => ({
  Position: i, Probability: u[i], Amplitude: x[i]
})))
```

<!-- shared:density -->
## Probability Density Function

$$
p[n] = \frac{1}{\pi\gamma\left[1 + \left(\frac{n - x_0}{\gamma}\right)^2\right]}
$$

Here $x_0$ is the finite location (median and mode), and $\gamma\gt0$ is
the scale or half-width at half-maximum. It is **not** a standard deviation.
The formula integrates to one, as is also seen from its CDF:

$$
F(n)=\frac12+\frac1\pi\arctan\left(\frac{n-x_0}{\gamma}\right).
$$
<!-- /shared -->

<!-- shared:tails -->
## Statistical Properties

| Property | Value         |
| -------- | ------------- |
| Mean     | **Undefined** |
| Variance | **Undefined** |
| Median   | $x_0$         |
| Mode     | $x_0$         |
| FWHM     | $2\gamma$     |

The density tails decay as $1/n^2$. Its positive and negative first-moment
integrals diverge separately, so symmetry does not supply a mean. The Cauchy
principal value equals $x_0$, but that is a different notion from expectation.
Finite samples have calculable sample averages; those averages do not
concentrate at $x_0$ as more independent Cauchy observations are added.
The first and third quartiles are $x_0-\gamma$ and $x_0+\gamma$.

## Tail Comparison: Cauchy vs Gaussian

These are **two-sided** tail probabilities. Distance is measured in the
Gaussian’s standard deviation or the Cauchy’s scale, respectively; those are
different parameters.

| Distance | Gaussian: $P(\lvert X-\mu\rvert\gt k\sigma)$ | Cauchy: $P(\lvert X-x_0\rvert\gt k\gamma)$ |
| -------- | -------------------------------- | -------------------------------- |
| $k=3$    | 0.270%                           | 20.483%                          |
| $k=5$    | 0.0000573%                       | 12.567%                          |
| $k=10$   | about $1.52\times10^{-21}$%      | 6.345%                           |

The Cauchy column follows directly from $1-2\arctan(k)/\pi$.

## Special Cases

- **Student's t**: Cauchy = $t$-distribution with 1 degree of freedom
- **Ratio of Gaussians**: $X/Y$ where $X, Y$ are independent $\mathcal{N}(0,1)$ follows Cauchy
<!-- /shared -->

<!-- shared:complex -->
## Applications

Use Cauchy samples to stress-test robust estimators and filters against
heavy-tailed disturbances. A Lorentzian **density shape** also models spectral
line broadening and resonance; drawing that deterministic profile is a
different task from generating Cauchy noise.

## Complex Cauchy Noise

For positive scale, complex mode draws **independent** Cauchy samples for
the real and imaginary parts.

```math
n[x] = n_1[x] + \mathrm{i}\,n_2[x], \quad n_1, n_2 \stackrel{\text{iid}}{\sim} \text{Cauchy}(x_0, \gamma)
```

Both components have the same location $x_0$ and scale $\gamma$ parameters. The resulting complex noise has:

- **Heavy tails** in both real and imaginary directions
- **Undefined mean and variance** (integrals diverge)
- **Extreme outliers** in both components independently

This product of two Cauchy component laws is not a rotationally invariant
complex distribution. It should not be interpreted as a Cauchy law for
complex magnitude.
<!-- /shared -->

<!-- shared:sampling -->
## Sampling limits

The generator uses the inverse CDF $x_0+\gamma\tan[\pi(U-1/2)]$.
Random draws come from a finite 32-bit uniform lattice. A draw of exactly zero
is placed at the midpoint of its first probability cell, $2^{-33}$, to avoid
the singular endpoint. Tail evaluation uses an equivalent cotangent formula
to avoid losing the small angle near $\pi/2$. No finite pseudorandom sample
set represents the entire unbounded mathematical distribution.
<!-- /shared -->

## How to check the calculation

The [noise generator](../src/signals/generators/noise.js) uses a
[Cauchy quantile calculation](../src/signals/cauchyQuantile.js).
Check each row in reverse with $u=1/2+\arctan(x)/\pi$. The uniform
generator with mean and half-width both 0.5 supplies the corresponding
draws between 0 and 1. A finite seed stream limits the largest
observable magnitude.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=lorentz-noise) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D generators, Lorentz Noise)](https://chirplet.xyz/tools/chirplet-audit/#signal1d:lorentz-noise). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D generators, Lorentz Noise)](https://chirplet.xyz/tools/chirplet-audit/#signal2d:lorentz-noise). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
