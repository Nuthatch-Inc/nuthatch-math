# Random Phase

<!-- Generated from Chirplet article metadata -->

## Summary

Uniform phase angles in scalar mode, or unit-magnitude phasors in complex mode. These two outputs have different ranges and statistics.

$$
p[\phi] = \frac{1}{2\pi}, \quad -\pi \leq \phi \lt \pi
$$

## Parameters

- **Seed** ($seed$) — Integer seed for reproducible random sequence

## Properties

- Default angle distribution uniform over $[-\pi, \pi)$
- Scalar angle mean: 0 for the default interval
- Default angle variance $\pi^2/3$
- 1D uses seed only; native 2D scalar output also has phase span and offset
- Used as phase component of complex signals

---

<!-- End generated reference -->

<!-- shared:example -->
## How does a random angle become a point on the unit circle?

With seed 17, generate five angles uniformly distributed over
$[-\pi,\pi)$ radians. Use the same seed to generate a complex number
for each angle. Its real and imaginary parts give the horizontal and
vertical coordinates of the point.

| Position | Radians | Real | Imaginary |
| --- | --- | --- | --- |
| 0 | 1.113068 | 0.441911 | 0.897059 |
| 1 | -1.931094 | -0.352552 | -0.935792 |
| 2 | 0.197191 | 0.980621 | 0.195915 |
| 3 | -2.101899 | -0.506485 | -0.862249 |
| 4 | -2.590022 | -0.851703 | -0.524026 |

The first angle lies between 0 and $\pi/2$, so both coordinates
are positive. The second lies between $-\pi$ and $-\pi/2$, so both
are negative. In either row, the squares of the coordinates add to
1 up to rounding. The direction changes while the radius stays fixed.
<!-- /shared -->

## Calculate the samples

The real mode returns angles. The complex mode returns the cosine and sine of those angles. The one-dimensional generator accepts only the seed as a distribution parameter.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const settings = {
  type: 'random-phase', dimension: 5, zeroCentered: false,
  params: { seed: 17 }
}
const angles = generate1D({ ...settings, mode: 'real' }).real
const { real, imag } = generate1D({ ...settings, mode: 'complex' })
console.table([0, 1, 2, 3, 4].map(x => ({
  Position: x, Radians: angles[x], Real: real[x], Imaginary: imag[x]
})))
```

<!-- shared:density -->
## Default angle density

$$
p[\phi] = \frac{1}{2\pi}, \quad -\pi \leq \phi \lt \pi
$$

## Scalar statistics for the default interval

| Property           | Value                       |
| ------------------ | --------------------------- |
| Mean               | 0                           |
| Variance           | $\pi^2/3$                   |
| Standard Deviation | $\pi/\sqrt{3} \approx 1.81$ |
| Range              | $2\pi$                      |

These are ordinary linear statistics of the represented angle values, not
circular statistics of a direction. Adding $2\pi$ to an angle changes its
linear mean but leaves its phasor unchanged.

## Complex Signal Construction

Picture a nonzero complex sample as an arrow. Its magnitude gives the length
of the arrow, and its phase $\phi$ gives the direction. The unit phasor
$e^{\mathrm{i}\phi}$ is an arrow of length 1 that points in that direction.
Multiplying it by the magnitude gives the sample.

$$
z = |z| \cdot e^{\mathrm{i}\phi}
$$

For example, draw a magnitude from a Rayleigh distribution. Independently
choose a phase uniformly over one full turn. The resulting complex sample
has independent real and imaginary parts. Each follows a Gaussian
distribution with mean zero, and both have the same variance.
<!-- /shared -->

<!-- shared:phasors -->
## Applications

Coherent noise simulation (laser/ultrasound/SAR speckle), phase retrieval algorithm testing, optical diffuser modeling, and Fourier-domain phase randomization.

## Complex Phasors

Random phase generates unit-magnitude complex phasors:

$$
z = e^{\mathrm{i}\phi} = \cos(\phi) + \mathrm{i}\sin(\phi), \quad \phi \sim \mathcal{U}(-\pi, \pi)
$$

Each generated phasor satisfies $|z|=1$ to floating-point precision. For a
full-circle uniform phase, $E[z]=0$, $E[|z|^2]=1$, and each Cartesian
component has mean zero and variance $1/2$. Real and imaginary components
are **not independent**: they obey $(\Re z)^2+(\Im z)^2=1$.

### Marginal Distributions

The real and imaginary parts each follow the **arcsine distribution**:

$$
f(x) = \frac{1}{\pi\sqrt{1 - x^2}}, \quad x \in (-1, 1)
$$

This distribution concentrates probability near $x = \pm 1$, producing characteristic peaks at the extremes in histograms of the real or imaginary components.
<!-- /shared -->

<!-- shared:sampling -->
## Reproducibility and transformed signals

The seed selects a deterministic pseudorandom stream; repeated seeds reproduce
the same values. A finite phase lattice approximates the ideal continuous
uniform law. Fixed-sample frequency and moment checks characterize the
generator without proving perfect randomness or independence.
<!-- /shared -->

## How to check the calculation

The [phase generator](../src/signals/generators/noise.js) maps each
[uniform draw](../src/signals/random.js) to $2\pi u-\pi$ radians.
You can recover the angle with the two-argument arctangent, taking
the imaginary part first and the real part second. At the negative
real axis the answers $\pi$ and $-\pi$ describe the same direction.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=random-phase) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D generators, Random Phase)](https://chirplet.xyz/tools/chirplet-audit/#signal1d:random-phase). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D generators, Random Phase)](https://chirplet.xyz/tools/chirplet-audit/#signal2d:random-phase). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
