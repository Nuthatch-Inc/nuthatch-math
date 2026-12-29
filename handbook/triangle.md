# Triangle

<!-- Generated from Chirplet article metadata -->

## Summary

A finite triangular pulse with a linear rise and fall

```math
f(x)=A_0\,\mathrm{TRI}\!\left[\frac{x-x_0}{b_0}\right]
=\begin{cases}
  A_0\left(1-\dfrac{|x-x_0|}{|b_0|}\right), & |x-x_0|\lt|b_0|,\\ 0, & |x-x_0|\geq|b_0|.
\end{cases}
```

## Parameters

- **Amplitude** ($A_0$) — Signed value at the center. Negative amplitude produces a downward triangle; zero gives the zero signal.
- **Center** ($x_0$) — Location of the peak or trough, in sample-coordinate units.
- **Half-Width** ($b_0$) — Positive distance from the center to either zero endpoint. The full base width is twice this value.

## Properties

- Center value: $f(x_0)=A_0$
- Zero at and beyond $x_0\pm|b_0|$; full base width $2|b_0|$
- Signed continuous area: $A_0|b_0|$
- Even about the center; continuous, with corners at the center and endpoints for nonzero amplitude
- Continuous Fourier pair: normalized sinc squared, with scale and translation factors

---

<!-- End generated reference -->

<!-- shared:example -->
## How steep are the sides of a triangular pulse?

Take a pulse of height 2 with center 3 and half-width 2. Its left
edge is at 1 and its right edge at 5. Read the changes from one sample
to the next in $`f(x)=2\,\mathrm{TRI}[(x-3)/2]`$.

| Position | Value |
| --- | --- |
| 0 | 0 |
| 1 | 0 |
| 2 | 1 |
| 3 | 2 |
| 4 | 1 |
| 5 | 0 |
| 6 | 0 |

The pulse rises by 2 over a distance of 2, giving slope 1.
After the peak the slope is $-1$. Each straight side reaches zero
at its endpoint. Half-height occurs halfway along each side, at
positions 2 and 4.
<!-- /shared -->

## Calculate the samples

With `zeroCentered: false`, the 8 sample positions run from 0 to 7. Each position equals its array index.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'triangle', dimension: 8, zeroCentered: false,
  params: { amplitude: 2, center: 3, width: 2 }
})

console.table([0, 1, 2, 3, 4, 5, 6].map(x => ({
  Position: x, 'Value': real[x]
})))
```

<!-- shared:definition -->
## Definition

The unit triangle has height 1 at the origin, falls linearly to zero at ±1,
and is zero beyond those endpoints:

$$
\mathrm{TRI}[u]=\max(0,1-|u|).
$$

With amplitude $A_0$, center $x_0$ and nonzero scale $b_0$,

```math
f(x)=A_0\,\mathrm{TRI}\!\left[\frac{x-x_0}{b_0}\right].
```
<!-- /shared -->

<!-- shared:area -->
## Shape, area and sampling

The support, including its boundary, is $[x_0-|b_0|,x_0+|b_0|]$ for nonzero
amplitude. Inside the two open ramps, the slopes are $A_0/|b_0|$ on the left and
$-A_0/|b_0|$ on the right. For nonzero amplitude, the classical derivative is undefined at the three
corners. Negative amplitude reverses the vertical direction.

The triangle's signed continuous area is base times height divided by two:

```math
\int_{-\infty}^{\infty}f(x)\,dx=A_0|b_0|.
```

The generator samples the function at the coordinates of the selected grid. A narrow
triangle can lie entirely between samples and produce all zeros. A triangle
centered exactly on a sample retains its center value. Sample sums approximate
integrals only when the grid resolves the function and includes its support;
cropping or sparse sampling can change the result. Finite-precision coordinates
also limit how accurately a very narrow translated feature can be positioned.
<!-- /shared -->

<!-- shared:fourier -->
## Continuous Fourier transform

Use frequency $\nu$ in cycles per coordinate unit and the transform convention

```math
F(\nu)=\int_{-\infty}^{\infty} f(x)e^{-\mathrm{i} 2\pi\nu x}\,dx.
```

With normalized $`\mathrm{SINC}_N(u)=\sin(\pi u)/(\pi u)`$ and its continuous value
1 at zero, the pair is

```math
F(\nu)=A_0|b_0|\,\mathrm{SINC}_N^2(b_0\nu)
       e^{-\mathrm{i} 2\pi\nu x_0}.
```

This formula uses normalized sinc. It follows from
$`\mathrm{RECT}*\mathrm{RECT}=\mathrm{TRI}`$ for unit-width, unit-height rectangles:
the convolution value is their overlap length. The convolution theorem then
squares the rectangle's normalized-sinc transform. Scaling sets the bandwidth
and area; translating adds the displayed phase factor.

For a triangle centered at zero with positive amplitude, the spectrum is real
and nonnegative. Negative amplitude reverses its sign, and a nonzero center
usually makes the spectrum complex. Thus positive cosine weights describe the
centered, nonnegative case, not every shifted or signed triangle.

A finite sampled FFT need not equal this continuous formula. Sampling aliases
the non-bandlimited spectrum; cropping changes the function; the FFT's selected
normalization affects its numerical scale. For instance, a unit triangle on an
integer grid has only one nonzero sample, so its finite DFT has constant
magnitude rather than a continuous sinc² shape.

## Uses

Triangle provides a finite linear weighting window, useful for apodization and
interpolation. Its continuous transform's envelope decays as inverse frequency
squared, faster than Rectangle's inverse-frequency envelope, at the cost of a
wider central lobe for the same support. Convolution and autocorrelation of unit
rectangles provide useful ways to construct and interpret it.
<!-- /shared -->

## How to check the calculation

The [triangle generator](../src/signals/generators/piecewise.js) uses the absolute value of the
[nonzero scale](../src/signals/generators/triangleParameters.js). Change *width* to $-2$
and compare every row. The slopes remain unchanged. To check the area,
sum the samples and compare with half the base times the height.
The equality here relies on having all three corners on this unit grid.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=triangle) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:triangle). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
