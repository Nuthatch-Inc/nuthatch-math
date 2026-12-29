# Radial bandpass filtering of images

<!-- Generated from Chirplet article metadata -->

## Summary

A 2D bandpass filter passes a ring of spatial frequencies around zero frequency. It attenuates frequencies below the inner cutoff and above the outer cutoff.

```math
H_{\text{BP}}^{2D}(u,v) =
\begin{cases}
1 & \text{if } r_L \leq r \leq r_H \\ 0 & \text{otherwise}
\end{cases}
```

## Parameters

- **Low Cutoff** ($r_L$) — Lower radial cutoff in bins divided by image width
- **High Cutoff** ($r_H$) — Upper radial cutoff in bins divided by image width
- **Shape** ($\text{shape}$) — Filter shape (rectangular=ideal brick-wall, others have smooth roll-off)
- **Rolloff** ($\Delta$) — Transition width for Gaussian and cosine; unused by Butterworth and rectangular.
- **Order** ($n$) — Steepness from 1 to 10. Integer values give conventional Butterworth orders; fractional values interpolate the magnitude profile.

## Properties

- The **radius** $r = \sqrt{u^2 + v^2}/W$ measures the distance from DC in bins divided by the image width $W$. This puts the radius and the cutoff controls in the same units.
- **Annular passband**: Passes spatial frequencies in the ring $[r_L, r_H]$.
- **Multiple shapes**: Rectangular (ideal), Gaussian, Butterworth, Cosine.
- **Configurable steepness**: For smooth shapes, Order controls roll-off sharpness at both edges.

---

<!-- End generated reference -->

A radial bandpass selects a ring of frequencies around zero frequency
(DC). The filter can isolate structure at a particular spatial scale.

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

Write $a$ and $b$ for the lower and upper cutoffs in bins, with $a\leq b$.
The rectangular shape passes $a\leq q\leq b$ and rejects all other bins.
<!-- /shared -->

<!-- shared:example -->
## Which bins lie on a ring of zero width?

Use eight columns and four rows. Set both edges of a rectangular
band to 0.25. This selects an exact radius of two bins. The columns
$U,V$ are the signed frequency indices.

| U | V | Radius | Gain |
| --- | --- | --- | --- |
| 0 | 0 | 0 | 0 |
| 1 | 0 | 1 | 0 |
| 2 | 0 | 2 | 1 |
| 0 | -2 | 2 | 1 |
| 2 | 1 | 2.23607 | 0 |
| 3 | 0 | 3 | 0 |

Only the rows with $U^2+V^2=4$ pass. The full grid contains one
more such bin, $(-2,0)$. The upper and lower vertical Nyquist indices
represent a single bin on this grid.
<!-- /shared -->

## Calculate gains at six bins

```js
import { createFilterResponse } from '@nuthatch/math/signals/operations/filterShapes.js'

const width = 8
const gain = createFilterResponse('bandpass', {
  lowCutoff: 0.25, highCutoff: 0.25, shape: 'rectangular'
}, width)
const bins = [[0, 0], [1, 0], [2, 0], [0, -2], [2, 1], [3, 0]]
console.table(bins.map(([u, v]) => {
  const radius = Math.hypot(u, v)
  return { U: u, V: v, Radius: radius, Gain: gain(radius) }
}))
```

## Check the result

The three retained bins out of 32 each contribute $1/32$ at the
origin when filtering a unit impulse there. Their sum is $3/32$.
A radius between sampled rings would retain no bins.

The example evaluates the [radial gain](../src/signals/operations/filterShapes.js)
at selected bins. Applying the full 2D filter requires WebGL textures.
For a rectangular image, equal distances in bins can correspond to
different numbers of cycles per pixel on the two axes.

See the [implementation](../src/operations2d/unary/FrequencyFilter2DOp.js) and the
[operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=bandpass-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:bandpass). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
