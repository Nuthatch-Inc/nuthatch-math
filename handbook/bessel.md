# Bessel

<!-- Generated from Chirplet article metadata -->

## Summary

Solutions to Bessel's differential equation; fundamental in wave propagation, diffraction, and cylindrical coordinate systems. The zero-order function $J_0[x]$ resembles a damped cosine; higher orders exhibit delayed oscillations.

$$
A_0 \cdot J_n\left[\pi\frac{u}{b_0}\right],\quad u=x-x_0\text{ or }|x-x_0|
$$

## Parameters

- **Argument** — Signed (default) preserves the sign of x−center. Symmetric / radial uses its absolute value. Odd integer orders differ. Even integer orders agree. For half-integer orders use radial to see both sides.
- **Amplitude** ($A_0$) — Scale factor multiplying the Bessel function
- **Center** ($x_0$) — Translation parameter; shifts the function horizontally
- **Width** ($b_0$) — Scaling parameter controlling the argument; larger width stretches the function
- **Order** ($n$) — Order from 0 to 100 in steps of ½. Half-integer orders require a nonnegative argument.

## Properties

- Zero-order at origin: $J_0[0] = 1$; higher orders: $J_n[0] = 0$ for $n \gt 0$
- First zero of $J_0$: at argument $\approx 2.4048$
- For fixed order and large positive $x$, $J_n[x] \approx \sqrt{\frac{2}{\pi x}} \cos\left[x - \frac{n\pi}{2} - \frac{\pi}{4}\right]$
- Amplitude has power-law decay proportional to $x^{-1/2}$
- Zero spacing: approaches $\pi$ as $x \to \infty$ (at order ½ the positive zeros already have uniform spacing)
- Signed mode has even symmetry for even orders and odd symmetry for odd orders; symmetric/radial mode is always even about its center
- Infinite support; oscillates with decreasing amplitude
- Adjacent orders approach a 90° phase difference at large positive arguments

---

<!-- End generated reference -->

<!-- shared:example -->
## How can a nonzero Bessel function give a row of zeros?

Compare two radial profiles of order $1/2$, both with amplitude 1
and center 0. Width 2 gives argument $\pi|x|/2$. Width 1 doubles
that argument to $\pi|x|$.

| Position | Width 2 | Width 1 |
| --- | --- | --- |
| -3 | -0.367553 | 0.000000 |
| -2 | 0.000000 | 0.000000 |
| -1 | 0.636620 | 0.000000 |
| 0 | 0.000000 | 0.000000 |
| 1 | 0.636620 | 0.000000 |
| 2 | 0.000000 | 0.000000 |
| 3 | -0.367553 | 0.000000 |

For positive $u$, the function $J_{1/2}(u)$ is a sine multiplied
by $\sqrt{2/(\pi u)}$. At $x=1$ the first profile has argument
$\pi/2$, giving $2/\pi$. The second has argument $\pi$, giving zero.
Every nonzero integer position in the second profile lands on a
sine zero. At the center the limit is also zero. The function still
has lobes between the sampled positions.
<!-- /shared -->

## Calculate the samples

The parameter `exponent` gives the Bessel order. The radial argument uses the absolute distance from the center. Index 8 is position 0.

```js
import { generate1D } from '@nuthatch/math/generate1d'

function bessel(width) {
  return generate1D({
    type: 'bessel', dimension: 16,
    params: { amplitude: 1, center: 0, width, exponent: 0.5, argument: 'radial' }
  }).real
}

const wide = bessel(2)
const narrow = bessel(1)
console.table([-3, -2, -1, 0, 1, 2, 3].map(x => ({
  Position: x, 'Width 2': wide[8 + x], 'Width 1': narrow[8 + x]
})))
```

## Bessel functions of the first kind

<!-- shared:definition -->
Bessel functions of the first kind $J_n[x]$ are solutions to Bessel's differential equation, appearing naturally in problems with cylindrical or spherical symmetry.

## Standard Forms

**Series definition** for integer order $n \geq 0$:

```math
J_n[x] = \sum_{m=0}^{\infty} \frac{(-1)^m}{m! \, (n+m)!} \left(\frac{x}{2}\right)^{n+2m}
```

**General parameterized form**:

$$
A_0 \cdot J_n\left[\pi \frac{x - x_0}{b_0}\right]
$$
<!-- /shared -->

<!-- shared:properties -->
## Key Properties

The zero-order Bessel function has **peak value** $J_0[0] = 1$ at the origin. Higher orders vanish there. For integer orders $J_n(-x)=(-1)^nJ_n(x)$, so even orders are even and odd orders are odd. Both have **infinite support**, with oscillations whose envelope decays as $|x|^{-1/2}$.

The **first positive zeros** occur at arguments near $2.4048$ for $J_0$ and $3.8317$ for $J_1$. For these two orders the spacing between successive zeros approaches $\pi$. For order ½ that spacing is exactly $\pi$.

The zero-order function $J_0$ resembles a damped cosine, while higher orders show a characteristic "delay" before their first oscillation. At large positive arguments, adjacent orders approach a 90° phase difference.
<!-- /shared -->

<!-- shared:half-order -->
## Half-integer orders

At order $1/2$, a radial argument gives matching lobes on both sides of the center. For positive argument $u$,

```math
J_{1/2}(u) = \sqrt{\frac{2}{\pi u}}\,\sin u.
```
<!-- /shared -->

<!-- shared:fourier -->
## Fourier Transform

Use the convention $`\hat f(\xi)=\int_{-\infty}^{\infty} f(x)e^{-2\pi\mathrm{i}\xi x}\,dx`$.
For $a\gt0$, the continuous order-zero spectrum is **bandlimited**.

```math
\mathcal{F}\{J_0(2\pi ax)\}(\xi)=
\begin{cases}
\dfrac{1}{\pi\sqrt{a^2-\xi^2}}, & |\xi|\lt a,\\ 0, & |\xi|\gt a.
\end{cases}
```
<!-- /shared -->

<!-- shared:approximations -->
## Asymptotic Behavior

For fixed order and large positive $x$:

$$
J_n[x] \approx \sqrt{\frac{2}{\pi x}} \cos\left[x - \frac{n\pi}{2} - \frac{\pi}{4}\right]
$$

- Amplitude decay: $\propto x^{-1/2}$
- Positive zero spacing approaches $\pi$. For order ½ it equals $\pi$ throughout.

## Recurrence Relations

For $x\gt0$ the neighboring orders satisfy

$$
\frac{2n}{x} J_n[x] = J_{n-1}[x] + J_{n+1}[x]
$$

$$
2 \frac{dJ_n}{dx} = J_{n-1}[x] - J_{n+1}[x]
$$

**Special case**: $\frac{dJ_0}{dx} = -J_1[x]$
<!-- /shared -->

## How to check the calculation

The [Bessel generator](../src/signals/generators/kernels.js) evaluates order $1/2$ through the
[normalized sinc](../src/signals/sincKernel.js), which keeps integer
zeros exact. The [order and argument settings](../src/signals/generators/besselParameters.js)
also allow a signed argument. For order $1/2$ a negative argument
has no real output. The returned sample is then `NaN`. The radial
choice with positive width avoids that restriction. For a separate
check compare $J_{1/2}(3\pi/2)=-2/(\pi\sqrt{3})$ with position 3
of the first profile. See the [implementation guide](../METHODS.md#bessel-functions-and-circular-diffraction)
for reference calculations and accuracy limits.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=bessel) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:bessel). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-28.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
