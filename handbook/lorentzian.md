# Lorentzian

<!-- Generated from Chirplet article metadata -->

## Summary

The Lorentzian has a symmetric peak with tails that fall off more slowly than those of a Gaussian. Amplitude sets the value at the center.

$$
\frac{A_0}{1 + \left(\frac{2\pi(x - x_0)}{\alpha}\right)^2}
$$

## Parameters

- **Amplitude** ($A_0$) — Value at the center; negative amplitude inverts the curve
- **Center** ($x_0$) — Center of symmetry and location of the largest absolute value
- **Width** ($\alpha$) — Scale parameter; full width at half maximum is |α|/π

## Properties

- Value at the center: $f(x_0)=A_0$
- Continuous signed area: $A_0|\alpha|/2$
- Continuous signal energy: $A_0^2|\alpha|/4$
- Symmetric about the center; inverse-square tails
- Half-width at half maximum: $|\alpha|/(2\pi)$
- Full width at half maximum: $|\alpha|/\pi$
- Easton's unit-area LOR is obtained with amplitude 2 and width 1

---

<!-- End generated reference -->

<!-- shared:example -->
## How wide is the peak when the width parameter is about 6.28?

Set the peak amplitude to 1, center to 0 and width parameter
$\alpha$ to $2\pi$. The factors of $2\pi$ cancel and the curve
reduces to $1/(1+x^2)$.

| Position | Value |
| --- | --- |
| -3 | 0.100000 |
| -2 | 0.200000 |
| -1 | 0.500000 |
| 0 | 1.000000 |
| 1 | 0.500000 |
| 2 | 0.200000 |
| 3 | 0.100000 |

At $x=\pm1$ the denominator is 2. The distance between the
two half-height samples is 2. At twice that distance from the
center, $x=\pm2$, the denominator is 5, so the height is still
one fifth of the peak.
<!-- /shared -->

## Calculate the samples

The 16 samples run from -8 to 7. Array index 8 holds the value at $x=0$.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'lorentzian', dimension: 16,
  params: { amplitude: 1, center: 0, width: 2 * Math.PI }
})

console.table([-3, -2, -1, 0, 1, 2, 3].map(x => ({
  Position: x, 'Value': real[8 + x]
})))
```

## Peak amplitude and width

<!-- shared:definition -->
The Lorentzian describes an idealized spectral line shape and resonant response. It is symmetric about its center and has longer tails than a Gaussian. The generator uses a peak-amplitude parameter:

$$
f(x)=\frac{A_0}{1+\left(\frac{2\pi(x-x_0)}{\alpha}\right)^2}.
$$
<!-- /shared -->

<!-- shared:normalization -->
## Easton's Unit-Area Convention

Easton's Chapter 6 defines

```math
\mathrm{LOR}_{E}[x]=\frac{2}{1+(2\pi x)^2}.
```

It has peak 2 and area 1. The scaled profile is related to it by

```math
f(x)=\frac{A_0}{2}\,\mathrm{LOR}_{E}\!\left[\frac{x-x_0}{\alpha}\right].
```

Set amplitude to 2, center to 0 and width to 1 to reproduce that curve. Amplitude 1 and width 1 instead give peak 1 and area 1/2. At $x=1$, these values are approximately 0.049409 and 0.024705, respectively. The generated numerical equations show the rational formula explicitly so that the peak-amplitude convention is clear.

## Width, Area and Energy

Write $\gamma=|\alpha|/(2\pi)$. At $x=x_0\pm\gamma$, the value is $A_0/2$.
For nonzero amplitude, these points mark half the peak magnitude on either
side of the center.

- Half-width at half maximum is $\gamma=|\alpha|/(2\pi)$.
- Full width at half maximum is $2\gamma=|\alpha|/\pi$.

The width parameter is neither the half-width nor a statistical standard deviation. The continuous signed area and signal energy are

```math
\int_{-\infty}^{\infty}f(x)\,dx=\frac{A_0|\alpha|}{2},
\qquad
\int_{-\infty}^{\infty}|f(x)|^2\,dx=\frac{A_0^2|\alpha|}{4}.
```

These distinguish peak normalization from area or energy normalization. For any positive width, amplitude $2/|\alpha|$ makes the curve a unit-area Cauchy probability density. Its center is a location parameter (also its median and mode), but its mean and variance are undefined. Symmetry alone does not make its mean converge.
<!-- /shared -->

<!-- shared:tails -->
## Tails and Finite Sampling

Far from its center,

$$
f(x)\sim\frac{A_0\alpha^2}{4\pi^2(x-x_0)^2}.
$$

This inverse-square decay is slower than the Gaussian's decay. A finite signal window therefore omits a tail contribution that can still be noticeable. For a centered interval of half-length R, the fraction of continuous area retained is

```math
\frac{2}{\pi}\arctan\!\left(\frac{R}{\gamma}\right),\qquad R\gt0,
```

for a nonzero curve. This approaches 1 gradually as the window grows. Comparing Lorentzian and Gaussian curves also depends on their peak and width normalization; there is no universal crossover at $|x|=1$.

A narrow curve centered between samples may not attain its continuous peak on the sampled grid. A sample sum approximates an integral only after accounting for sample spacing. Floating-point values can underflow in extreme tails, even though the nonzero continuous curve has infinite support.
<!-- /shared -->

<!-- shared:fourier -->
## Fourier Transform

Using frequency in cycles per coordinate unit and Fourier kernel $e^{-2\pi\mathrm{i} x\xi}$,

```math
\mathcal{F}\{f\}(\xi)
=\frac{A_0|\alpha|}{2}\,e^{-|\alpha|\,|\xi|}
 e^{-2\pi\mathrm{i} x_0\xi}.
```

The spectral magnitude has a two-sided exponential envelope. Translation adds the displayed linear phase factor; negative amplitude also reverses the sign. For Easton's centered unit-area curve, the transform is simply $e^{-|\xi|}$.
<!-- /shared -->

<!-- shared:uses -->
## Uses

Lorentzian curves model idealized lifetime or collision broadening, resonances and Cauchy probability densities. Their long tails make them useful for contrasting window truncation and statistical moments with the Gaussian.
<!-- /shared -->

## How to check the calculation

The [Lorentzian generator](../src/signals/generators/kernels.js) evaluates the
[rational profile](../src/signals/generators/lorentzianParameters.js) in a form that
avoids squaring very large distances. Check the tails by taking
the reciprocal of the height and subtracting 1 to obtain $x^2$.
The continuous area is $\pi$ in this example. A finite grid leaves
out the tails on both sides.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=lorentzian) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:lorentzian). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
