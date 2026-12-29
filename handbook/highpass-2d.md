# Radial highpass filtering of images

<!-- Generated from Chirplet article metadata -->

## Summary

A 2D highpass filter attenuates low spatial frequencies and passes higher ones. This makes fine detail more prominent relative to smooth variations in the image.

```math
H_{\text{HP}}^{2D}(u,v) =
\begin{cases}
0 & \text{if } r \leq r_c \\ 1 & \text{if } r \gt r_c
\end{cases}
```

## Parameters

- **Cutoff** ($r_c$) — Radial cutoff in bins divided by image width (0.5 = horizontal Nyquist)
- **Shape** ($\text{shape}$) — Filter shape (rectangular=ideal brick-wall, others have smooth roll-off)
- **Rolloff** ($\Delta$) — Transition width for Gaussian and cosine; unused by Butterworth and rectangular.
- **Order** ($n$) — Steepness from 1 to 10. Integer values give conventional Butterworth orders; fractional values interpolate the magnitude profile.

## Properties

- The **radius** $r = \sqrt{u^2 + v^2}/W$ measures the distance from DC in bins divided by the image width $W$. This puts the radius and the cutoff controls in the same units.
- **Butterworth**: Lowpass and highpass are power-complementary, not amplitude-complementary.
- **Multiple shapes**: Rectangular (ideal), Gaussian, Butterworth, Cosine.
- **Configurable steepness**: For smooth shapes, Order controls roll-off sharpness.

---

<!-- End generated reference -->

A radial highpass attenuates bins near zero frequency (DC). The
Butterworth shape increases the gain gradually with distance from DC.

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

Write $c$ for the cutoff in bins. The rectangular shape rejects $q\leq c$ and passes
$q\gt c$. In particular, a bin exactly at the cutoff belongs to the lowpass side.
<!-- /shared -->

<!-- shared:butterworth -->
### Butterworth

For order $n$ and $q\gt0$, use

$$H(q)=\frac{1}{\sqrt{1+(c/q)^{2n}}},\qquad H(0)=0.$$

For a positive cutoff, the gain there is $1/\sqrt{2}$, approximately −3.01 dB
(half the input power), at every order. Increasing $n$ steepens the transition.
With cutoff zero, DC is still rejected and every nonzero bin passes.
<!-- /shared -->

<!-- shared:example -->
## How fast does the gain rise through a Butterworth cutoff?

Use an eight-column, four-row image, order 2 and a cutoff of 0.25.
The cutoff radius is 2 bins. The signed bin indices $U,V$ give the radius
$q=\sqrt{U^2+V^2}$.

| U | V | Radius | Gain |
| --- | --- | --- | --- |
| 0 | 0 | 0 | 0 |
| 1 | 0 | 1 | 0.242536 |
| 2 | 0 | 2 | 0.707107 |
| 0 | -2 | 2 | 0.707107 |
| 2 | 1 | 2.23607 | 0.780869 |
| 3 | 0 | 3 | 0.913812 |

At radius 2 the amplitude gain is $1/\sqrt{2}$ and the power gain
is $1/2$. At $(2,1)$ the radius is $\sqrt{5}$, giving a gain of
$1/\sqrt{1+16/25}=5/\sqrt{41}$.
<!-- /shared -->

## Calculate gains at six bins

```js
import { createFilterResponse } from '@nuthatch/math/signals/operations/filterShapes.js'

const width = 8
const gain = createFilterResponse('highpass', {
  cutoff: 0.25, shape: 'butterworth', order: 2
}, width)
const bins = [[0, 0], [1, 0], [2, 0], [0, -2], [2, 1], [3, 0]]
console.table(bins.map(([u, v]) => {
  const radius = Math.hypot(u, v)
  return { U: u, V: v, Radius: radius, Gain: gain(radius) }
}))
```

## Check the result

At radius 1 the highpass gain is $1/\sqrt{17}$. The corresponding
lowpass gain is $4/\sqrt{17}$. Squaring and adding gives 1, as required
for this Butterworth pair.

The example evaluates the [radial gain](../src/signals/operations/filterShapes.js)
at selected bins. Applying the full 2D filter requires WebGL textures.
For a rectangular image, equal distances in bins can correspond to
different numbers of cycles per pixel on the two axes.

See the [implementation](../src/operations2d/unary/FrequencyFilter2DOp.js) and the
[operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=highpass-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:highpass). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
