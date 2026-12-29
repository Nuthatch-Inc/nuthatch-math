# Chirp (Sine)

<!-- Generated from Chirplet article metadata -->

## Summary

Sine wave with a swept phase; the default quadratic phase gives a linear frequency sweep

$$
A_0 \cdot \sin\left[\pi\frac{(x-x_{0})^{n}}{\alpha^{n}}+\phi_{0}\right]
$$

## Parameters

- **Amplitude** ($A_0$) — Signed scale. A negative amplitude reverses the sign of the sine.
- **Center** ($x_0$) — The chirp uses this position as its reference. With Exponent set to 2, the oscillations slow down as you approach the center and speed up as you move away.
- **Chirp rate** ($\alpha$) — Nonzero coordinate scale. At exponent 2 the frequency slope is 1/α² cycles/sample².
- **Initial phase** ($\phi_0$) — Phase offset in radians
- **Exponent** ($n$) — Positive integer phase exponent (1–1000); n=2 is quadratic (Fresnel)

---

<!-- End generated reference -->

<!-- shared:example -->
## Why does a sine chirp return to zero before completing a cycle?

Take a quadratic sine chirp of amplitude 1 with center and initial phase
0 and scale 32. The phase $\pi(x/32)^2$ gives the angle around a circle.
The sample is the vertical coordinate of the point on the unit circle.

| Position | Sine |
| --- | --- |
| 0 | 0.000000 |
| 16 | 0.707107 |
| 24 | 0.980785 |
| 32 | 0.000000 |
| 40 | -0.980785 |

At $x=32$ the point has traveled half a turn. The vertical coordinate
is zero, just as it was at the start. At $x=40$ the angle is $25\pi/16$,
so the point lies below the horizontal axis. The first full turn ends
at $x=32\sqrt{2}\approx45.25$, between samples.
<!-- /shared -->

## Calculate the samples

With `zeroCentered: false`, the 256 sample positions run from 0 to 255. Each position equals its array index.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'sine-chirp', dimension: 256, zeroCentered: false,
  params: { amplitude: 1, center: 0, width: 32, exponent: 2, phase: 0 }
})

console.table([0, 16, 24, 32, 40].map(x => ({
  Position: x, 'Sine': real[x]
})))
```

<!-- shared:definition -->
## Formula

$$
A_0 \cdot \sin\left[\pi\frac{(x-x_{0})^{n}}{\alpha^{n}}+\phi_{0}\right]
$$

## Key Properties

The unwindowed sine chirp has a constant envelope of magnitude $|A_0|$. In the specific continuous
case $A_0=1$, $x_0=0$, $\alpha=1$, $\phi_0=0$, $n=2$, the oscillatory integral
over the whole real line is $1/\sqrt{2}$ (about 0.7071). This is not generally
the sum of a finite sampled chirp.

For the default $n=2$, the specified phase has local frequency
$\xi(x)=(x-x_0)/\alpha^2$ cycles per sample. The oscillations slow down
toward the center and speed up away from it.

When centered at the origin with $\phi_0 = 0$, the sine chirp passes through zero at center. For even exponents (including the default $n=2$), it has **even symmetry**: $f[x_0 + h] = f[x_0 - h]$. The default exponent $n=2$ produces a quadratic phase, known as the Fresnel chirp.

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

For the sine chirp specifically:

```math
\mathcal{F}\left\{\sin[\pi x^2]\right\} = -\sin\left[\pi\left(\xi^2 - \frac{1}{4}\right)\right]
```

In this formula, first subtract $\pi/4$ (one eighth of a cycle) from
$\pi\xi^2$. Then take the sine and reverse its sign. At $\xi=0$ this
gives $-\sin(-\pi/4)=1/\sqrt{2}$, matching the integral above.
This relationship connects the chirp to Fresnel diffraction integrals,
radar signal processing and the fractional Fourier transform.

## Applications

- Fresnel diffraction in optics (near-field wave propagation)
- Radar and sonar (pulse compression, range resolution)
- Fractional Fourier transform implementations
- Time-frequency analysis (linear frequency modulation)

These continuous identities assume the parameters shown in the formulas. A
finite sampled FFT also includes windowing, aliasing and normalization. Local
frequencies beyond half the sample rate alias rather than continuing to increase
visibly.
<!-- /shared -->

## How to check the calculation

The [sine chirp generator](../src/signals/generators/chirps.js) uses the [phase in half turns](../src/signals/generators/chirpPhase.js).
The *width* parameter sets the scale $\alpha$. For a check on the sweep,
subtract the phases at consecutive positions. From $x$ to $x+1$ the angle
advances by $(2x+1)\pi/1024$. Once the advance exceeds $\pi$, uniformly
spaced samples can make the rotation appear to reverse direction.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=sine-chirp) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:sine-chirp). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
