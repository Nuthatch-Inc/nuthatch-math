# Parzen Window

<!-- Generated from Chirplet article metadata -->

## Summary

The Parzen window tapers smoothly from its value at the center to zero at each edge. Its shape is a scaled cubic B-spline. You can use it in spectral analysis and kernel density estimation.

$$
A_0 \cdot \mathrm{PARZ}\left[\frac{x - x_0}{b}\right]
$$

## Parameters

- **Amplitude** ($A_0$) — Signed value at the window center.
- **Center** ($x_0$) — Horizontal position where the window takes its center value.
- **Half Width** ($b$) — Distance from the center to either edge. The full span is $2|b|$.

## Properties

- Finite support: $|x - x_0| \leq |b|$
- Center value: $f(x_0) = A_0$
- $C^2$ continuous (continuous value, first, and second derivatives)
- Scaled cubic B-spline
- Peak sidelobe: $-53$ dB

---

<!-- End generated reference -->

<!-- shared:example -->
## Where do the two cubic pieces of the Parzen window meet?

Set the center to 0, the amplitude to 1 and the half-width to 4.
Divide the distance from the center by 4 to obtain a fraction $u$.
The inner cubic reaches the outer cubic at $u=1/2$.

| Position | Weight |
| --- | --- |
| 0 | 1.000000 |
| 1 | 0.718750 |
| 2 | 0.250000 |
| 3 | 0.031250 |
| 4 | 0.000000 |
| 5 | 0.000000 |

At position 2 the inner formula gives
$1-6(1/2)^2+6(1/2)^3=1/4$. The outer formula gives
$2(1-1/2)^3=1/4$ as well. From position 2 to position 3 the
remaining distance to the edge halves. Cubing that distance
divides the weight by eight, from $1/4$ to $1/32$.
<!-- /shared -->

## Calculate the samples

The 16 samples run from -8 to 7. Array index 8 holds the value at $x=0$. The parameter `width` measures the distance from the center to either endpoint.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'parzen-window', dimension: 16,
  params: { amplitude: 1, center: 0, width: 4 }
})

console.table([0, 1, 2, 3, 4, 5].map(x => ({
  Position: x, 'Weight': real[8 + x]
})))
```

<!-- shared:definition -->
## Description

The **Parzen window** (also called the de la Vallée Poussin window) is a scaled cubic B-spline. Its first and second derivatives are continuous across the entire support.

For normalized argument $u = (x - x_0) / b$:

```math
\mathrm{PARZ}[u] = \begin{cases}
1 - 6u^2 + 6|u|^3 & |u| \leq \frac{1}{2} \\[4pt]
2(1 - |u|)^3 & \frac{1}{2} \lt |u| \leq 1 \\[4pt]
0 & |u| \gt 1
\end{cases}
```

## Piecewise Structure

The Parzen window consists of two regions:

### Inner Region ($|u| \leq 0.5$)

A polynomial that's flat at the center with quadratic and cubic terms:
$$w = 1 - 6u^2 + 6|u|^3$$

### Outer Region ($0.5 \lt |u| \leq 1$)

A cubic that smoothly approaches zero:
$$w = 2(1 - |u|)^3$$

Both regions join smoothly at $|u| = 0.5$ with matching values, first derivatives, and second derivatives.

## Spectral Properties

| Property         | Value          |
| ---------------- | -------------- |
| Main lobe width  | ≈8 bins (between first zeros) |
| Peak sidelobe   | −53 dB         |
| Sidelobe rolloff | −24 dB/octave  |
| Coherent gain  | 0.375          |

The Parzen window has **−24 dB/octave** sidelobe rolloff, even faster than the Hann or Blackman windows, making distant sidelobes negligible.
<!-- /shared -->

<!-- shared:spline -->
## Relationship to B-Splines

Convolving four identical rectangles gives the cubic B-spline.

If $`B_3=\mathrm{RECT}*\mathrm{RECT}*\mathrm{RECT}*\mathrm{RECT}`$ uses
unit-width, unit-height rectangles, then the peak-one window on $[-1,1]$ is

$$\mathrm{PARZ}(u)=\frac32 B_3(2u).$$

The coordinate and amplitude factors give the support and peak used here.

This convolution origin explains its smoothness properties.

## Smoothness Properties

| Derivative     | At Edges | At Center | At \|u\|=0.5  |
| -------------- | -------- | --------- | ------------- |
| Value          | 0        | 1         | 0.25          |
| 1st derivative | 0        | 0         | Continuous    |
| 2nd derivative | 0        | −12       | Continuous    |
| 3rd derivative | ±12 inside; 0 outside | ±36 | Discontinuous |

The window is $C^2$ continuous (continuous second derivative). The third derivative is discontinuous at $|u| = 0.5$, at $u = 0$, and at the support edges $u=±1$.
<!-- /shared -->

<!-- shared:applications -->
## Applications

### Kernel Density Estimation

For density estimation, divide the unit-amplitude window by its area, $3|b|/4$. The resulting kernel has:

- Finite support, limiting the range of each contribution
- Continuous first and second derivatives
- Nonnegative values and unit integral

### Spectral Analysis

Good choice when very low sidelobes are needed but the wider main lobe is acceptable.

### Time Series Analysis

Used in Parzen's method for spectral density estimation of random processes.

## Window Function Comparison

| Window     | Main Lobe  | Peak Sidelobe | Rolloff        | Smoothness |
| ---------- | ---------- | -------------- | -------------- | ---------- |
| Hann       | 4 bins     | −31 dB         | −18 dB/oct     | $C^1$      |
| Blackman   | 6 bins     | −58 dB         | −18 dB/oct     | $C^1$      |
| **Parzen** | **8 bins** | **−53 dB**     | **−24 dB/oct** | **$C^2$**  |
| Welch      | 2.86 bins     | −21 dB         | −12 dB/oct     | $C^0$      |

## Reading the Spectral Numbers

These values describe the unit-amplitude window and are approximate continuous
or long-window limits. A frequency bin here means the reciprocal of the full
window support; finite sampled windows can differ slightly. Zero-to-zero main
lobe width is distinct from the full −3 dB width (about **1.82 bins**).
<!-- /shared -->

<!-- shared:fourier -->
## Continuous Normalization and Spectrum

For a unit-amplitude window, the mean over its support is $3/8$ and the mean
square is $151/560$. Let $L=2|b|$. With Fourier kernel
$e^{-\mathrm{i} 2\pi\nu x}$ and normalized sinc, the exact continuous transform is

```math
W(\nu)=\frac{3A_0L}{8}e^{-\mathrm{i} 2\pi\nu x_0}
\mathrm{sinc}^4\!\left(\frac{L\nu}{4}\right).
```

The sinc fourth power follows from the four-rectangle convolution above;
it is not just a fit to the spectral envelope. A finite sampled FFT still has
the sampling qualifications stated with the spectral table.
<!-- /shared -->

## How to check the calculation

The [Parzen generator](../src/signals/generators/windows.js) switches formulas at half the
half-width. Differentiate both cubics with respect to $u$ on the
positive side. Their slopes at $u=1/2$ are both $-3/2$ and their
second derivatives there are both 6. For slopes measured per
sample, divide by 4. A finite set of sampled values alone cannot
establish that the derivatives match.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=parzen-window) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:parzen-window). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
