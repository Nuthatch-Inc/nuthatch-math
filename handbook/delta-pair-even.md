# Delta Pair (Even)

<!-- Generated from Chirplet article metadata -->

## Summary

The even delta pair places two impulses of equal weight at equal distances from the center. Their combined weight is twice the weight of one impulse. A finite grid can leave one or both impulses outside the plot.

$$
A_0\delta\left(x-x_0+b_0\right) + A_0\delta\left(x-x_0-b_0\right)
$$

## Parameters

- **Amplitude** ($A_0$) — Each impulse contributes A₀ to the sample at its position. In the continuous formula, A₀ is the area of each impulse.
- **Center** ($x_0$) — Center of symmetry between the two deltas
- **Spacing** ($b_0$) — Distance from center to each delta

## Properties

- Even symmetry about the center: $f(x_0+t)=f(x_0-t)$
- The two ideal impulses have a total signed area of $2A_0$.
- Two delta functions at positions $x_0 - b_0$ and $x_0 + b_0$
- Both deltas have identical amplitude $A_0$

---

<!-- End generated reference -->

<!-- shared:example -->
## How far apart are the two impulses?

Give each impulse weight 3. Set the center to 1.5 and the spacing
to 1.5. Round the center and spacing separately to the nearest integer,
with ties going to the larger integer.

| Position | Value |
| --- | --- |
| -1 | 0 |
| 0 | 3 |
| 1 | 0 |
| 2 | 0 |
| 3 | 0 |
| 4 | 3 |
| 5 | 0 |

Both numbers round to 2. Subtract and add the spacing to get
positions $2-2=0$ and $2+2=4$. The impulses are four samples apart.
Rounding only after adding the original numbers would incorrectly
put the right impulse at 3.
<!-- /shared -->

## Calculate the samples

The 16 samples run from -8 to 7. Array index 8 holds the value at $x=0$.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'delta-pair-even', dimension: 16,
  params: { amplitude: 3, center: 1.5, width: 1.5 }
})

console.table([-1, 0, 1, 2, 3, 4, 5].map(x => ({
  Position: x, 'Value': real[8 + x]
})))
```

<!-- shared:definition -->
## Definition

Using the double-delta notation from Bracewell:

$$
\delta\delta[x] \equiv \delta[x + 1] + \delta[x - 1]
$$

The scaled and translated form places deltas at $x_0 \pm b_0$:

$$
A_0 \cdot \left( \delta[x - x_0 + b_0] + \delta[x - x_0 - b_0] \right)
$$
<!-- /shared -->

<!-- shared:scaling -->
## Scaling Property

$$
\delta\delta\left[\frac{x}{b}\right] = |b| \cdot \left( \delta[x + b] + \delta[x - b] \right)
$$

For $b\ne0$, unit-weight deltas at $\pm b$ satisfy:

$$
\frac{1}{|b|} \delta\delta\left[\frac{x}{b}\right] = \delta[x + b] + \delta[x - b]
$$

## Key Properties

The even delta pair has **even symmetry** about its center—the two deltas have identical amplitude and are positioned equidistant on either side. The **total area** is $2A_0$ (both impulses have the same sign as $A_0$).

For nonzero amplitude, the pair has **support** at two points separated by
$2|b_0|$. At zero spacing those points coincide. At zero amplitude the
support is empty.
<!-- /shared -->

<!-- shared:fourier -->
## Fourier Transform

At center zero, the Fourier transform of the ideal even pair is a cosine wave. Each impulse contributes a complex exponential, and the imaginary parts cancel.

```math
\mathcal{F}\left\{A_0 \cdot \left(\delta[x + b_0] + \delta[x - b_0]\right)\right\} = 2A_0 \cos[2\pi b_0 \xi]
```

For center $x_0\ne0$, multiply this expression by
$e^{-2\pi\mathrm{i}\xi x_0}$. Symmetry about a shifted center does not imply a
purely real or imaginary spectrum in the original coordinate system.

As the spacing increases, the cosine oscillates more rapidly as the frequency changes. The Fourier transform of a cosine wave also produces a pair of impulses with equal weights.

## Applications

- Modeling symmetric impulse pairs in signal processing
- Representing two-slit diffraction patterns (Young's experiment)
- Describing symmetric boundary conditions
- Building blocks for more complex delta arrays (COMB function)
<!-- /shared -->

## How to check the calculation

The [even-pair generator](../src/signals/generators/impulses.js) adds the two contributions. The
sample sum is 6 whenever both locations fit on the grid, even if
*width* rounds to zero and both contributions land at the center.
An impulse outside the grid contributes nothing to the sum.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=delta-pair-even) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-29, for readability by GPT-6.3 Astra Max on 2026-12-29, for editing by GPT-6.3 Astra Max on 2026-12-29.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:delta-pair-even). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-29.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
