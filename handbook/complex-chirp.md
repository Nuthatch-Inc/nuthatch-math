# Complex Chirp

<!-- Generated from Chirplet article metadata -->

## Summary

A complex-valued function with constant magnitude and a swept phase; models frequency-swept signals in optics and radar.

$$
A_0 \cdot e^{\mathrm{i} \left[\pi\frac{(x - x_0)^n}{\alpha^n} + \phi_0\right]}
$$

## Parameters

- **Amplitude** ($A_0$) — Signed scale; the constant magnitude is |A₀|
- **Center** ($x_0$) — Horizontal shift (center position of the chirp)
- **Chirp Rate** ($\alpha$) — Nonzero coordinate scale; smaller absolute values give faster phase variation
- **Initial Phase** ($\phi_0$) — Initial phase offset at the center position
- **Exponent** ($n$) — Positive integer phase exponent (1–1000); n=2 is quadratic (Fresnel chirp)

## Properties

- Constant magnitude $|f[x]| = |A_0|$ for all $x$.
- For integer $n$, phase follows a power law: $\Phi[x] = \pi(x-x_0)^n/\alpha^n + \phi_0$
- For $n=2$, instantaneous frequency increases linearly with $x$.
- Real part is chirp (polynomial-phase cosine): $`\Re\{f[x]\} = A_0\cos[\Phi]`$
- Imaginary part is sine-chirp: $`\Im\{f[x]\} = A_0\sin[\Phi]`$

---

<!-- End generated reference -->

<!-- shared:example -->
## Why do the two components meet at position 16?

A complex chirp traces a circle as its phase changes. With amplitude 1,
center 0, scale 32, exponent 2 and no phase offset, the angle at position
$x$ is $\pi(x/32)^2$ radians. The real component gives the horizontal
coordinate and the imaginary component gives the vertical coordinate.

| Position | Real | Imaginary |
| --- | --- | --- |
| -32 | -1.000000 | 0.000000 |
| -16 | 0.707107 | 0.707107 |
| 0 | 1.000000 | 0.000000 |
| 16 | 0.707107 | 0.707107 |
| 32 | -1.000000 | 0.000000 |

At $x=16$ the angle is $\pi/4$. A point halfway around the first
quadrant has equal coordinates. Their squares must add to 1, so each is
$1/\sqrt{2}$. Doubling the distance to 32 quadruples the angle to $\pi$.
The point now lies on the negative real axis. Squaring the distance
explains why the samples at $-16$ and 16 coincide.
<!-- /shared -->

## Calculate the samples

The 256 samples run from -128 to 127. Array index 128 holds the value at $x=0$.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real, imag } = generate1D({
  type: 'complex-chirp', dimension: 256,
  params: { amplitude: 1, center: 0, width: 32, exponent: 2, phase: 0 }
})

console.table([-32, -16, 0, 16, 32].map(x => ({
  Position: x, 'Real': real[128 + x], 'Imaginary': imag[128 + x]
})))
```

<!-- shared:phase -->
## General Form

The polynomial phase $\Phi$ determines the angle in Euler's formula.

```math
\begin{gathered}
\Phi[x] = \pi\left(\frac{x - x_0}{\alpha}\right)^n + \phi_0\\ f[x]=A_0 e^{\mathrm{i}\Phi[x]}\\ =A_0\left(\cos\Phi[x]+\mathrm{i}\sin\Phi[x]\right)
\end{gathered}
```

## Real and Imaginary Parts

The two parts share the same phase.

```math
\begin{gathered}
\Re\{f[x]\} = A_0 \cos\Phi[x]\\ \Im\{f[x]\} = A_0 \sin\Phi[x]
\end{gathered}
```

## Instantaneous Frequency

For $n=2$ (quadratic phase), the instantaneous frequency varies linearly:

$$
\xi[x] = \frac{1}{2\pi}\frac{d\Phi}{dx} = \frac{x - x_0}{\alpha^2}
$$

For either sign of nonzero width, this signed frequency increases through zero at $x_0$.
Its magnitude decreases toward the center from the left and increases away from
the center on the right. Negative frequency describes the opposite direction
of complex phase rotation, not a negative audible pitch.

## Magnitude and Phase

The magnitude is constant:
$$|f[x]| = |A_0|$$

For integer $n$ and positive amplitude, the unwrapped phase is
$$\Phi[x] = \pi\frac{(x - x_0)^n}{\alpha^n} + \phi_0.$$

The displayed complex argument wraps this phase modulo $2\pi$. Negative
amplitude adds $\pi$ to the argument, and zero amplitude has no defined phase.

## Exponent

The exponent $n$ is a positive integer from 1 to 1000. $n=1$ gives a fixed-frequency
sinusoid; $n=2$ gives the default linear frequency sweep. Even powers have even
phase about the center; odd powers have odd phase before adding $\phi_0$.
Positive integer powers keep the polynomial phase real on both sides of the center.
<!-- /shared -->

<!-- shared:fourier -->
## Fourier Transform

For the **continuous** Fourier transform with kernel
$e^{-\mathrm{i}2\pi\xi x}$, the quadratic chirp ($n=2$, $x_0=\phi_0=0$,
$A_0=1$) has the following oscillatory-integral transform pair.

```math
\begin{gathered}
f(x)=e^{\mathrm{i}\pi x^2/\alpha^2}\\ \mathcal{F}\{f\}(\xi)=|\alpha|\,e^{\mathrm{i}\pi/4}e^{-\mathrm{i}\pi\alpha^2\xi^2}
\end{gathered}
```

The reciprocal quadratic phase makes chirps useful in Fresnel propagation and
the fractional Fourier transform. This is a quadratic-chirp identity, not a
claim that every exponent is self-Fourier. A finite sampled FFT also includes
windowing, sampling, and the selected FFT normalization.
<!-- /shared -->

<!-- shared:fresnel -->
## Relationship to Fresnel Integrals

The running integral of a unit quadratic chirp traces a Cornu spiral. Its real and imaginary coordinates come from the Fresnel integrals $C$ and $S$.

```math
\begin{gathered}
F(x)=\int_0^x e^{\mathrm{i}\pi t^2}\,dt\\ =\frac{C(\sqrt{2}x)+\mathrm{i} S(\sqrt{2}x)}{\sqrt{2}}
\end{gathered}
```

Here $C$ and $S$ use the standard Fresnel-integral definition with phase
$\pi t^2/2$. The $\sqrt{2}$ factors account for this page’s phase $\pi t^2$.
See [NIST DLMF, Fresnel integrals](https://dlmf.nist.gov/7.2.iii).
<!-- /shared -->

## How to check the calculation

The [chirp generator](../src/signals/generators/chirps.js) uses a [phase calculation](../src/signals/generators/chirpPhase.js)
and a [sine and cosine calculation](../src/signals/generators/chirpCarrier.js). The parameter
$\alpha$ is called *width* in the code. At any position, squaring the two
components and adding them gives the squared amplitude, up to rounding.
That check also works for a chirp sampled too sparsely to resolve its
oscillations, so check the phase increments separately.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=complex-chirp) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:complex-chirp). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
