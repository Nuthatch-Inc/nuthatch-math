# Square Wave

<!-- Generated from Chirplet article metadata -->

## Summary

The sign of a biased cosine selects +A₀ or −A₀. At exact equality with zero, the output is zero.

$$
A_0 \cdot \text{SGN}\left[b + \cos\left[\frac{2\pi}{X_0}(x - x_0) + \phi_0\right]\right]
$$

## Parameters

- **Amplitude** ($A_0$) — Magnitude scale for the high and low levels. A zero biased cosine gives zero.
- **Center** ($x_0$) — Horizontal shift (position of the origin or reference point)
- **Line Pair** ($X_0$) — Spatial period (distance for one complete cycle of positive and negative lobes)
- **Initial Phase** ($\phi_0$) — Initial phase offset in radians; shifts the transitions between lobes
- **Bias** ($b$) — Additive bias controlling duty cycle

## Properties

- The pattern repeats every $|X_0|$. Bias changes the lengths of the two lobes.
- The output is $+A_0$, $-A_0$ or zero. A biased cosine of exactly zero gives zero.
- Even function when centered at origin with zero phase ($x_0 = 0, \phi_0 = 0$).
- Duty cycle controlled by bias $b$: $b=0$ gives 50%, $b\gt1$ or $b\lt-1$ gives 100% or 0%.
- At zero bias the Fourier series contains only odd harmonics of the fundamental frequency.

---

<!-- End generated reference -->

<!-- shared:example -->
## How many samples of a square wave can be zero?

Use a period of 8, amplitude 1, center 0, zero bias and an initial
phase of $90^\circ$. Compare all eight positions in a centered record.
The wave takes the sign of a cosine, including zero at each crossing.

| Position | Value |
| --- | --- |
| -4 | 0 |
| -3 | 1 |
| -2 | 1 |
| -1 | 1 |
| 0 | 0 |
| 1 | -1 |
| 2 | -1 |
| 3 | -1 |

The cosine argument is $\pi x/4+\pi/2$. At $x=-4$ and $x=0$
it equals $-\pi/2$ and $\pi/2$. Those two samples vanish. The other
six split evenly between $+1$ and $-1$. The mean square is therefore
$6/8=0.75$, although the continuous mean square over a period is 1.
<!-- /shared -->

## Calculate the samples

The 8 samples run from -4 to 3. Array index 4 holds the value at $x=0$. The parameter `width` sets the period. Supply the phase in radians.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'square-wave', dimension: 8,
  params: { amplitude: 1, center: 0, width: 8, phase: Math.PI / 2, bias: 0 }
})

console.table([-4, -3, -2, -1, 0, 1, 2, 3].map(x => ({
  Position: x, 'Value': real[4 + x]
})))
```

<!-- shared:definition -->
## Definition and parameters

Write the phase as

$$
\theta(x)=\frac{2\pi(x-x_0)}{X_0}+\phi_0.
$$

Then

```math
f(x)=A_0\mathrm{sgn}[b+\cos\theta(x)]
=\begin{cases}
 A_0 & b+\cos\theta(x)\gt0,\\ 0 & b+\cos\theta(x)=0,\\ -A_0 & b+\cos\theta(x)\lt0.
\end{cases}
```
<!-- /shared -->

<!-- shared:duty -->
## Duty cycle and bias

Duty cycle $D$ is the fraction of a period where the signum argument is positive,
before multiplication by the signed amplitude:

$$
D=\frac{\arccos(-b)}{\pi},\qquad -1\leq b\leq1.
$$

- At $b=0$, $D=1/2$.
- At $b=1/2$, $D=2/3$; at $b=-1/2$, $D=1/3$.
- At $b=1$, the output is $A_0$ except for isolated zeros at cosine minima.
- At $b=-1$, the output is $-A_0$ except for isolated zeros at cosine maxima.
- For $b\gt1$ or $b\lt-1$, the result is constant $A_0$ or $-A_0$, respectively.

Those isolated zeros do not change the continuous duty cycle, but a sampled
plot can land on them. The mean over a period is $A_0(2D-1)$, and the
mean-square value is $A_0^2$. The variance about the mean is
$4A_0^2D(1-D)$. Finite sampled statistics need not equal these integrals.
<!-- /shared -->

<!-- shared:spectrum -->
## Fourier series

For $-1\lt b\lt1$, the Fourier series in the phase variable is

$$
f(x)=A_0(2D-1)+\frac{4A_0}{\pi}
\sum_{k=1}^{\infty}\frac{\sin(k\pi D)}{k}\cos[k\theta(x)].
$$

At 50% duty cycle, the even harmonics vanish:

$$
f(x)=\frac{4A_0}{\pi}\sum_{n=0}^{\infty}
\frac{(-1)^n}{2n+1}\cos[(2n+1)\theta(x)].
$$

This includes both center and phase shifts. At a jump, the series converges to
the midpoint, zero, matching signum. At $b=\pm1$, the Fourier series represents
the constant almost everywhere; it cannot encode an isolated changed point.

For the centered, zero-phase, 50%-duty waveform with $X_0\gt0$, let
$\xi_0=1/X_0$. Under the transform kernel $e^{-2\pi\mathrm{i}\xi x}$,

```math
\mathcal F\{f\}(\xi)=\frac{2A_0}{\pi}
\sum_{n=0}^{\infty}\frac{(-1)^n}{2n+1}
\left[\delta(\xi-(2n+1)\xi_0)+\delta(\xi+(2n+1)\xi_0)\right].
```

A nonzero center adds the factor $e^{-2\pi\mathrm{i}\xi x_0}$; a nonzero phase
adds the corresponding harmonic phase. These are distributional transforms of
an infinite periodic waveform. A finite sampled FFT also reflects window length,
coherent sampling and aliasing. An ideal square wave has infinitely many
harmonics, so finite-rate sampling cannot retain them all.
<!-- /shared -->

## How to check the calculation

The [wave generator](../src/signals/generators/waves.js) finds exact transitions using
[phase and duty cycle](../src/signals/generators/squareWaveShape.js). Shift the phase back
to zero. The two zeros move to $x=-2$ and $x=2$. With a small further
phase change both crossings can fall between samples, leaving only
the two plateau values in the array.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=square-wave) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:square-wave). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-29.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
