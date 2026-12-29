# Chirp (Cosine)

<!-- Generated from Chirplet article metadata -->

## Summary

Cosine wave with a swept phase; the default quadratic phase gives a linear frequency sweep

$$
A_0 \cdot \cos\left[\pi\frac{(x-x_{0})^{n}}{\alpha^{n}}+\phi_{0}\right]
$$

## Parameters

- **Amplitude** ($A_0$) — Signed scale. A negative amplitude reverses the sign of the cosine.
- **Center** ($x_0$) — The chirp uses this position as its reference. With Exponent set to 2, the oscillations slow down as you approach the center and speed up as you move away.
- **Chirp rate** ($\alpha$) — Nonzero coordinate scale. At exponent 2 the frequency slope is 1/α² cycles/sample².
- **Initial phase** ($\phi_0$) — Phase offset in radians
- **Exponent** ($n$) — Positive integer phase exponent (1–1000); n=2 is quadratic (Fresnel)

---

<!-- End generated reference -->

<!-- shared:example -->
## How far from the center does the chirp reach its first minimum?

For a cosine chirp with amplitude 1, center 0, scale 4, exponent 2
and zero initial phase, the angle is $\pi(x/4)^2$. Follow the cosine
from the center in either direction.

| Position | Cosine |
| --- | --- |
| -4 | -1.000000 |
| -2 | 0.707107 |
| 0 | 1.000000 |
| 2 | 0.707107 |
| 4 | -1.000000 |

The first minimum occurs when the angle reaches $\pi$, at $x=\pm4$.
At half that distance the angle has reached only a quarter of $\pi$.
The cosine there is $\sqrt{2}/2$. This change in angle explains why
the curve is so flat near the center.
<!-- /shared -->

## Calculate the samples

The 16 samples run from -8 to 7. Array index 8 holds the value at $x=0$.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'cosine-chirp', dimension: 16,
  params: { amplitude: 1, center: 0, width: 4, exponent: 2, phase: 0 }
})

console.table([-4, -2, 0, 2, 4].map(x => ({
  Position: x, 'Cosine': real[8 + x]
})))
```

<!-- shared:definition -->
## Formula

$$
A_0 \cdot \cos\left[\pi\frac{(x-x_{0})^{n}}{\alpha^{n}}+\phi_{0}\right]
$$

## Key Properties

The unwindowed cosine chirp has a constant envelope of magnitude $|A_0|$. In the specific continuous
case $A_0=1$, $x_0=0$, $\alpha=1$, $\phi_0=0$, $n=2$, the oscillatory integral
over the whole real line is $1/\sqrt{2}$ (about 0.7071). This is not generally
the sum of a finite sampled chirp.
<!-- /shared -->

<!-- shared:symmetry -->
## Symmetry about the center

An even exponent gives an even waveform about the center for every initial
phase. With an odd exponent, zero initial phase also gives an even
cosine chirp, while a quarter-turn initial phase gives an odd one.

## Exponent

The exponent $n$ is a positive integer from 1 to 1000. $n=1$ gives a fixed-frequency
sinusoid; $n=2$ gives the default linear frequency sweep. Even powers have even
phase about the center; odd powers have odd phase before adding $\phi_0$.
Positive integer powers keep the polynomial phase real on both sides of the center.
<!-- /shared -->

<!-- shared:fourier -->
## Fourier Transform

With the continuous Fourier kernel $e^{-\mathrm{i}2\pi\xi x}$, the standard
quadratic chirp has the oscillatory-integral transform pair:

```math
\mathcal{F}\left\{e^{\mathrm{i}\pi x^2}\right\} = e^{-\mathrm{i}\pi\xi^2} \cdot e^{\mathrm{i}\pi/4}
```

For the cosine chirp specifically:

```math
\mathcal{F}\left\{\cos[\pi x^2]\right\} = \cos\left[\pi\left(\xi^2 - \frac{1}{4}\right)\right]
```

The transform is another quadratic cosine chirp. Its phase is
$\pi\xi^2-\pi/4$, one eighth of a cycle behind $\pi\xi^2$.
This relationship connects the chirp to Fresnel diffraction integrals
and the fractional Fourier transform.

These continuous identities assume the parameters shown in the formulas. A
finite sampled FFT also includes windowing, aliasing and normalization. Local
frequencies beyond half the sample rate alias rather than continuing to increase
visibly.
<!-- /shared -->

## How to check the calculation

The [generator](../src/signals/generators/chirps.js) takes the cosine of a [polynomial phase](../src/signals/generators/chirpPhase.js).
The parameter *width* gives the scale $\alpha$. As a second check, try
position 6. The angle $9\pi/4$ gives the value at position 2 again,
even though the phase has advanced by a full turn. A list of equal
sample values alone cannot tell you how many turns occurred in between.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=cosine-chirp) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:cosine-chirp). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
