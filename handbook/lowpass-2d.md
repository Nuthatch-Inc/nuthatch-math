# Radial lowpass filtering of images

<!-- Generated from Chirplet article metadata -->

## Summary

A 2D lowpass filter passes low spatial frequencies and attenuates higher ones. It smooths the image by reducing fine detail.

```math
H_{\text{LP}}^{2D}(u,v) =
\begin{cases}
1 & \text{if } r \leq r_c \\ 0 & \text{if } r \gt r_c
\end{cases}
```

## Parameters

- **Cutoff** ($r_c$) — Radial cutoff in bins divided by image width (0.5 = horizontal Nyquist)
- **Shape** ($\text{shape}$) — Filter shape (rectangular=ideal brick-wall, others have smooth roll-off)
- **Rolloff** ($\Delta$) — Transition width for Gaussian and cosine; unused by Butterworth and rectangular.
- **Order** ($n$) — Steepness from 1 to 10. Integer values give conventional Butterworth orders; fractional values interpolate the magnitude profile.

## Properties

- The **radius** $r = \sqrt{u^2 + v^2}/W$ measures the distance from DC in bins divided by the image width $W$. This puts the radius and the cutoff controls in the same units.
- **Frequency selective**: Attenuates spatial frequencies beyond $r_c$.
- **Multiple shapes**: Rectangular (ideal), Gaussian, Butterworth, Cosine.
- **Configurable steepness**: For smooth shapes, Order controls roll-off sharpness.

---

<!-- End generated reference -->

A radial lowpass keeps bins near the zero-frequency component (DC).
In an image, these bins describe broad variations in brightness.

<!-- shared:mask -->
This filter multiplies each two-dimensional Fourier coefficient by a
nonnegative gain and takes the inverse fast Fourier transform (FFT). It acts on both real and imaginary input channels, adds no
phase shift, and treats the finite image as periodic (circular filtering).

Let $q=\sqrt{u^2+v^2}$, where $u,v$ are signed horizontal and vertical **bin
indices** relative to DC. Divide the radius by the image width $W$ to get the
normalized frequency $r=q/W$. The response formulas below use bins. Multiply each cutoff and
rolloff setting by the image width $W$ to convert it to bins.
<!-- /shared -->

<!-- shared:response -->
## Filter responses

Write $c$ for the cutoff in bins. The rectangular shape passes $q\leq c$ and rejects
$q\gt c$. At the boundary the gain is exactly 1.
<!-- /shared -->

<!-- shared:example -->
## How does the cutoff treat the short axis of a rectangular image?

Use an image eight columns wide and four rows high. The rectangular
lowpass cutoff of 0.25 gives a radius of $8\times0.25=2$ bins.
Compare the signed horizontal and vertical indices $U,V$ below.

| U | V | Radius | Gain |
| --- | --- | --- | --- |
| 0 | 0 | 0 | 1 |
| 1 | 0 | 1 | 1 |
| 2 | 0 | 2 | 1 |
| 0 | -2 | 2 | 1 |
| 2 | 1 | 2.23607 | 0 |
| 3 | 0 | 3 | 0 |

The bins $(2,0)$ and $(0,-2)$ both pass. The first represents two
cycles across eight columns. The second represents two cycles across
just four rows. The diagonal bin $(2,1)$ lies beyond the cutoff
because $\sqrt{5}\gt2$.
<!-- /shared -->

## Calculate gains at six bins

```js
import { createFilterResponse } from '@nuthatch/math/signals/operations/filterShapes.js'

const width = 8
const gain = createFilterResponse('lowpass', {
  cutoff: 0.25, shape: 'rectangular'
}, width)
const bins = [[0, 0], [1, 0], [2, 0], [0, -2], [2, 1], [3, 0]]
console.table(bins.map(([u, v]) => {
  const radius = Math.hypot(u, v)
  return { U: u, V: v, Radius: radius, Gain: gain(radius) }
}))
```

## Check the result

For this mask you can compare $U^2+V^2$ with 4 using integers.
Every row at or below that limit has gain 1, including both points
on the boundary.

The example evaluates the [radial gain](../src/signals/operations/filterShapes.js)
at selected bins. Applying the full 2D filter requires WebGL textures.
For a rectangular image, equal distances in bins can correspond to
different numbers of cycles per pixel on the two axes.

See the [implementation](../src/operations2d/unary/FrequencyFilter2DOp.js) and the
[operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=lowpass-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:lowpass). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
