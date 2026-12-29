# Gaussian

<!-- Generated from Chirplet article metadata -->

## Summary

A Gaussian is a symmetric, bell-shaped function whose width sets its horizontal scale. The standard Gaussian $e^{-\pi x^2}$ has unit area. In Chirplet, an exponent of 2 gives a Gaussian. Larger exponents give a superGaussian with a flatter peak.

$$
A_0 \cdot \mathrm{GAUS}\left[\frac{x-x_{0}}{b_0};n\right] = A_0 \ e^{-\pi\left|\frac{x-x_{0}}{b_0}\right|^{n}}
$$

## Parameters

- **Amplitude** ($A_0$) — Value at the center; negative amplitude inverts the curve
- **Center** ($x_0$) — Center of symmetry and location of the largest absolute value
- **Width** ($b_0$) — Positive spatial scale; for n = 2, b₀ = √(2π) σ, rather than σ itself
- **Exponent** ($n$) — Real-valued shape exponent from 1 to 1000; n = 2 is Gaussian, n = 1 is symmetric exponential

## Properties

- Unscaled Gaussian (n=2): $\mathrm{GAUS}[x] = e^{-\pi x^2}$ has unit area
- Peak amplitude: $A_0$ at the center $x_0$
- At $x = x_0 \pm b_0$: amplitude ≈ $0.0432 \ A_0$ (using π factor in exponent)
- Even function when centered at origin: symmetric decay
- Infinite support for a nonzero continuous curve; finite-precision samples may round to zero in the tails
- For n = 2, the continuous Fourier transform is Gaussian; the unscaled centered case is self-reciprocal
- SuperGaussian (n > 2): flatter top, faster tail decay; (n = 1): symmetric exponential
- For n = 2, the corresponding probability density has standard deviation $\sigma = |b_0|/\sqrt{2\pi}$

---

<!-- End generated reference -->

<!-- shared:example -->
## What changes when you increase the exponent?

Compare two curves with amplitude 1, center 0 and width 16. The first is a
Gaussian with exponent 2. The second is a superGaussian with exponent 4.
At eight samples from the center, the second curve is almost twice as high
as the first. At 16 samples they meet again.

![The dashed curve for exponent 4 stays above the solid Gaussian between the center and 16. Both curves pass through the marked points at minus 16 and 16.](figures/gaussian-width.svg)

| Position | Exponent 2 | Exponent 4 |
| --- | --- | --- |
| -16 | 0.043214 | 0.043214 |
| -8 | 0.455938 | 0.821725 |
| 0 | 1.000000 | 1.000000 |
| 8 | 0.455938 | 0.821725 |
| 16 | 0.043214 | 0.043214 |

Why do the curves meet at the two marked points? Divide the distance
from the center by the width. At either point the ratio is 1. Raising 1
to any positive power leaves it unchanged, so both curves have height
$e^{-\pi}$ there.

At $x=8$ the ratio is $1/2$. Squaring it gives $1/4$, and raising it
to the fourth power gives $1/16$. The superGaussian is higher here
because $e^{-\pi/16}$ is larger than $e^{-\pi/4}$. Beyond the marked
points the ratio exceeds 1. The fourth power is now larger than the
square, so the superGaussian falls below the Gaussian.
<!-- /shared -->

## Run the comparison

The 64 samples have coordinates $-32$ through $31$. Array position 32
therefore holds the value at the origin.

```js
import { generate1D } from '@nuthatch/math/generate1d'

function profile(exponent) {
  return generate1D({
    type: 'gaussian', dimension: 64, zeroCentered: true,
    params: { amplitude: 1, center: 0, width: 16, exponent }
  }).real
}

const gaussian = profile(2)
const superGaussian = profile(4)
console.table([-16, -8, 0, 8, 16].map(x => ({
  Position: x, 'Exponent 2': gaussian[32 + x], 'Exponent 4': superGaussian[32 + x]
})))
```

<!-- shared:definition -->
## Standard Gaussian Form

In the convention used by Gaskill, the standard Gaussian has the form

$$
\mathrm{GAUS}[x]=e^{-\pi x^2}.
$$

The factor of $\pi$ makes the area under this particular curve equal to 1.
It also gives the curve a useful symmetry under the Fourier transform.

## SuperGaussian Family

Replacing the square by an absolute value raised to a power $n$ gives

$$
\mathrm{GAUS}[x;n]=e^{-\pi |x|^n}.
$$

Easton describes this family using positive integers. The absolute value
also lets us evaluate the formula at negative coordinates for real exponents
from 1 to 1000.

- At $n=1$ the curve has a cusp at the center and decays exponentially on each side.
- For $1\lt n\lt2$ the first derivative is continuous at the center, but the second derivative becomes unbounded nearby.
- At $n=2$ the curve is Gaussian.
- Above 2 the center flattens and the sides grow steeper. This shape is useful for modeling a laser beam with nearly uniform illumination across its center.

As $n$ grows without bound, the standard profile approaches a rectangle
of width 2. At the two boundary points $x=\pm1$, its value remains $e^{-\pi}$.

## General Form

Let $A_0$ be the value at the center $x_0$. The width parameter $b_0$
sets the horizontal scale. The shape exponent $n$ defaults to 2.

```math
f(x)=A_0\,e^{-\pi\left|\frac{x-x_0}{b_0}\right|^n}.
```

All parameters must be finite and the width must be nonzero. The absolute
value gives the same curve for either sign of the width. A negative
amplitude reflects a positive curve across the horizontal axis. An
amplitude of zero gives the zero signal.

## Key Properties

The curve is symmetric about $x_0$. For nonzero amplitude it extends to
infinity in both directions. Its magnitude falls to half its peak value
at two points separated by the full width at half maximum,

$$
2|b_0|\left(\frac{\ln 2}{\pi}\right)^{1/n}.
$$

The signed area and the energy of the continuous curve are

```math
\int_{-\infty}^{\infty} f(x)\,dx
=\frac{2 A_0 |b_0|\Gamma(1+1/n)}{\pi^{1/n}},
```

```math
\int_{-\infty}^{\infty}|f(x)|^2\,dx
=\frac{2 A_0^2 |b_0|\Gamma(1+1/n)}{(2\pi)^{1/n}}.
```

Here $\Gamma$ is the gamma function. For $n=2$ the area is $A_0|b_0|$
and the energy is $A_0^2|b_0|/\sqrt{2}$. To make a probability density,
set $A_0=1/|b_0|$. The resulting normal distribution has mean $x_0$
and standard deviation $\sigma=|b_0|/\sqrt{2\pi}$. For example, a width
of 16 corresponds to a standard deviation of about 6.38 samples.

A finite grid can miss the peak of a narrow curve centered between samples.
The window cuts off both tails, and very small values may round to zero.
To estimate the area from equally spaced samples, multiply their sum by
the sample spacing.
<!-- /shared -->

<!-- shared:fourier -->
## Fourier Transform

For $n=2$, use frequency $\xi$ in cycles per unit of $x$ and the
Fourier kernel $e^{-2\pi\mathrm{i} x\xi}$. The continuous transform is

```math
\widehat f(\xi)=A_0|b_0|\,e^{-\pi(b_0\xi)^2}
e^{-2\pi\mathrm{i} x_0\xi}.
```

The standard Gaussian is its own transform. Narrowing a Gaussian in
space broadens its spectrum. Moving the center changes the phase while
leaving the magnitude unchanged. A finite sampled transform approximates
this result when the sampling interval and the window capture the curve
adequately. A different shape exponent generally gives a different
transform pair.

To measure how concentrated the energy is, normalize $|f|^2$ and
$|\widehat f|^2$ to unit area. For a nonzero Gaussian the standard
deviations of these two distributions are $|b_0|/(2\sqrt{\pi})$ and
$1/(2\sqrt{\pi}|b_0|)$. Their product $1/(4\pi)$ attains the Fourier
uncertainty bound in these frequency units. Squaring the amplitude
before measuring the spread explains why the first of these widths
differs from the standard deviation of the probability density above.

## Applications

Gaussian filters smooth images and signals. In optical modeling, the
width describes how quickly a beam fades away from its axis. In spectral
analysis, a Gaussian window gives greater weight to samples near a chosen
time. The same mathematical form describes the ground state of the
quantum harmonic oscillator in position coordinates.
<!-- /shared -->

## How to check the implementation

The [Gaussian generator](../src/signals/generators/kernels.js) evaluates
the scaled exponential at each coordinate. The [parameter checks](../src/signals/generators/gaussianParameters.js)
enforce the exponent range. The [graphics code for separable images](../src/shaders/separable.js)
evaluates the profile with single-precision arithmetic. The example uses
the JavaScript generator. You can check its middle row directly and
compute the two values at $x=8$ as $e^{-\pi/4}$ and $e^{-\pi/16}$.

See [the implementation guide](../METHODS.md#gaussian-width-and-shape) for
the origin of the width convention and [Fourier transform](fft.md) for
the scaling of a finite transform.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=gaussian) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-28, for readability by GPT-6.1 Terra High on 2026-12-28, for illustrations by GPT-6.3 Astra Max on 2026-12-28, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:gaussian). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-28.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
