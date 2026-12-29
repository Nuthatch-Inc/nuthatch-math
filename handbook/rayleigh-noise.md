# Rayleigh Noise

<!-- Generated from Chirplet article metadata -->

## Summary

The magnitude of a complex sample follows the Rayleigh law when its real and imaginary parts are independent zero-mean Gaussians with the same positive variance. This law models fading and speckle amplitudes.

```math
p[n] = \frac{n}{\sigma^2} \exp\left[-\frac{n^2}{2\sigma^2}\right]\,\mathrm{STEP}[n]
```

## Parameters

- **Sigma** ($\sigma$) — Scale parameter; mode of distribution, mean = σ√(π/2)
- **Seed** ($seed$) — Integer seed for reproducible random sequence

## Properties

- Continuous distribution with nonnegative amplitudes ($n \geq 0$)
- Mean: $`\langle n \rangle = \sqrt{\pi/2}\,\sigma \approx 1.25\,\sigma`$
- Variance: $`(2 - \pi/2)\,\sigma^2 \approx 0.429\,\sigma^2`$
- Mode (peak): $\sigma$
- Magnitude of independent, zero-mean Gaussian real/imaginary components with equal variance $\sigma^2$

---

<!-- End generated reference -->

<!-- shared:example -->
## What happens to intensity when a Rayleigh amplitude doubles?

For a wave of amplitude $R$, take the intensity in units where
$I=R^2$. Draw five Rayleigh amplitudes with scale 1 and repeat with
scale 2. Use seed 17 for both. Compare the intensities.

| Position | Intensity at scale 1 | Intensity at scale 2 |
| --- | --- | --- |
| 0 | 2.261137 | 9.044547 |
| 1 | 0.428013 | 1.712053 |
| 2 | 1.515943 | 6.063771 |
| 3 | 0.361779 | 1.447115 |
| 4 | 0.183760 | 0.735038 |

Each amplitude doubles, so each intensity grows by a factor of
four. The first amplitude at scale 1 is about 1.504. Squaring it
gives about 2.261. Doubling the amplitude before squaring gives
about 9.045. The expected intensities are 2 and 8 because
$E[R^2]=2\sigma^2$.
<!-- /shared -->

## Calculate the samples

The parameter `center` sets the Rayleigh scale $\sigma$. The real channel holds the radii, which the example squares to get intensities.

```js
import { generate1D } from '@nuthatch/math/generate1d'

function radii(center) {
  return generate1D({
    type: 'rayleigh-noise', dimension: 5, zeroCentered: false,
    params: { center, seed: 17 }
  }).real
}

const a = radii(1)
const b = radii(2)
console.table([0, 1, 2, 3, 4].map(x => ({
  Position: x, 'Intensity at scale 1': a[x] ** 2, 'Intensity at scale 2': b[x] ** 2
})))
```

<!-- shared:density -->
## Probability Density Function

Easton’s equation 6.186 uses $a$ for the scale written here as $\sigma$.

```math
p_{\text{Rayleigh}}[n] = \frac{n}{\sigma^2} \exp\left[-\frac{n^2}{2\sigma^2}\right]\,\mathrm{STEP}[n]
```

where $\sigma\gt0$ is the scale parameter and $\mathrm{STEP}$ ensures $n \geq 0$.
The integral of the density is one: substitute $t=n^2/(2\sigma^2)$.
The cumulative distribution is

$$
F(r)=1-e^{-r^2/(2\sigma^2)},\qquad r\geq0.
$$
<!-- /shared -->

<!-- shared:gaussian -->
## Derivation from Gaussian

If $X$ and $Y$ are independent Gaussian variables with zero mean and variance $\sigma^2$:

$$
R = \sqrt{X^2 + Y^2}
$$

follows a Rayleigh distribution. This is the magnitude of $Z = X + \mathrm{i} Y$.

## Statistical Properties

Easton’s equations 6.187a and 6.187b give the mean and spread.

| Property           | Value                                           |
| ------------------ | ----------------------------------------------- |
| Mean               | $`\sqrt{\pi/2}\,\sigma \approx 1.25\,\sigma`$     |
| Variance           | $`(2 - \pi/2)\,\sigma^2 \approx 0.429\,\sigma^2`$ |
| Standard Deviation | $`\approx 0.655\,\sigma`$                         |
| Mode               | $\sigma$                                        |
<!-- /shared -->

<!-- shared:complex -->
## Applications

Rayleigh fading in wireless communications (no line-of-sight), speckle noise in coherent imaging (ultrasound, SAR radar), and ocean wave heights.

## Complex Rayleigh Noise

For complex-valued signals, Rayleigh noise generates a **random phasor** with Rayleigh-distributed magnitude and uniform phase:

```math
n[x] = r[x] \cdot e^{\mathrm{i}\phi[x]} = r[x]\cos(\phi[x]) + \mathrm{i}\,r[x]\sin(\phi[x])
```

where $r \sim \text{Rayleigh}(\sigma)$ and $\phi \sim U(-\pi, \pi)$ are independent.

This produces **circularly symmetric** complex noise: the joint distribution is rotationally invariant in the complex plane. The magnitude distribution has the Rayleigh density, which a finite histogram approximates. Phase is uniform for positive scale.

| Part      | Distribution                                       |
| --------- | -------------------------------------------------- |
| Real      | $r\cos(\phi) \sim \mathcal{N}(0, \sigma^2)$       |
| Imaginary | $r\sin(\phi) \sim \mathcal{N}(0, \sigma^2)$       |
| Magnitude | $r \sim \text{Rayleigh}(\sigma)$                   |
| Phase     | $\phi \sim U(-\pi, \pi)$                           |

The real and imaginary components are independent Gaussians. This produces the
same probability distribution as zero-mean complex Gaussian noise with standard
deviation $\sigma$ per component, using magnitude and phase to construct it.
<!-- /shared -->

<!-- shared:sampling -->
## Sampling and interpretation

For scalar samples, the generator applies the inverse CDF
$R=\sigma\sqrt{-2\ln(1-U)}$ to seeded uniform draws $U\in[0,1)$.
Complex mode adds a separately seeded uniform phase. Reusing a seed reproduces
the samples. Changing $\sigma$ rescales those draws. Moving the coordinate
origin preserves the sample sequence. The finite sample mean and variance
fluctuate around the theoretical values in the table.

For positive scale, $R^2$ is exponential with mean $2\sigma^2$, and the total
mean-square complex magnitude is $E[|Z|^2]=2\sigma^2$. Nonzero Gaussian means
produce a different magnitude distribution (Rice), so the zero-mean assumption
in the derivation is essential.
<!-- /shared -->

## How to check the calculation

The [Rayleigh generator](../src/signals/generators/noise.js) converts a
[seeded uniform draw](../src/signals/random.js) to a radius.
Divide either intensity column by $2\sigma^2$ to recover the
unit-mean exponential draws $-\ln(1-U)$. For example, both values in
the first row give about 1.131 after division. A zero scale makes every radius zero and
the division check no longer applies.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=rayleigh-noise) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for illustrations by GPT-6.3 Astra Max on 2026-12-25, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D generators, Rayleigh Noise)](https://chirplet.xyz/tools/chirplet-audit/#signal1d:rayleigh-noise). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D generators, Rayleigh Noise)](https://chirplet.xyz/tools/chirplet-audit/#signal2d:rayleigh-noise). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
