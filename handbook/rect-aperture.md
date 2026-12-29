# Rectangular Aperture (RECT 2D)

<!-- Generated from Chirplet article metadata -->

## Summary

A rectangular opening with half amplitude on each edge and quarter amplitude at a corner.

$$
f(x,y)=A_0\operatorname{rect}(x'/w)\operatorname{rect}(y'/h)
$$

## Parameters

- **Amplitude** ($A_0$) — Amplitude inside the aperture
- **Center X** ($x_0$) — Horizontal center position
- **Center Y** ($y_0$) — Vertical center position
- **Width** ($w$) — Full width of the rectangular aperture
- **Height** ($h$) — Full height of the rectangular aperture
- **Rotation** ($\theta$) — Rotation about the rectangle center. Positive angles turn the local X axis toward positive Y, counterclockwise with Math Y and clockwise with Image Y.

---

<!-- End generated reference -->

<!-- shared:example -->
## Why does a corner contribute less energy than a straight edge?

Take a rectangle of width 4, height 2 and amplitude 1. Center it at
the origin with no rotation. For each row, sum the amplitudes, then
sum their squares to find the energy in that row.

| y | Weight | Energy |
| --- | --- | --- |
| -1 | 2 | 0.875000 |
| 0 | 4 | 3.500000 |
| 1 | 2 | 0.875000 |

Across the center row the nonzero values are $1/2,1,1,1,1/2$.
Their sum is 4 and their squared sum is 3.5. The top and bottom rows
have half those amplitudes, including $1/4$ at each corner. Their
energies fall by a factor of four. The sampled weight totals 8 but the
sampled energy totals only 5.25.
<!-- /shared -->

## Run the example

Row 4 passes through the origin of this eight-row grid. Moving up by one
unit subtracts one from the row index.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'rect-aperture', rows: 8, cols: 16,
  params: { width: 4, height: 2 }
})
console.table([-1, 0, 1].map(y => {
  const start = (4 - y) * 16
  const row = real.slice(start, start + 16)
  const Weight = row.reduce((sum, a) => sum + a, 0)
  const Energy = row.reduce((sum, a) => sum + a * a, 0)
  return { y, Weight, Energy }
}))
```

<!-- shared:definition -->
## Formula and Boundary Convention

This aperture is the product of two **midpoint-valued rectangles**. With local coordinates

$$
x'=(x-x_0)\cos\theta+(y-y_0)\sin\theta,\qquad
y'=-(x-x_0)\sin\theta+(y-y_0)\cos\theta,
$$

its value is

```math
f(x,y)=A_0\operatorname{rect}(x'/w)\operatorname{rect}(y'/h),
\qquad
\operatorname{rect}(t)=\begin{cases}
1 & |t|<1/2,\\ 1/2 & |t|=1/2,\\ 0 & |t|>1/2.
\end{cases}
```

Straight edges have amplitude $A_0/2$ and corners have amplitude $A_0/4$.
Interior samples have amplitude $A_0$ and exterior samples are zero. At zero
rotation this agrees with two 1D Rectangle factors in a separable image, with
the amplitude assigned to one factor. This boundary convention does not change
the continuous integral or Fourier transform, but it matters in a sampled array
when a sample lies exactly on an edge. At 45° a width of $\sqrt2$ reaches
the adjacent sample rows parallel to the long side. A small change in angle
or width can move samples across an edge. Values are evaluated at sample
centers, so they do not measure the fraction of a pixel inside the opening.

Widths and heights are positive, finite full dimensions.
Amplitude may have either sign. All remaining parameters must be finite.

## Area and Energy

For $w,h>0$, the continuous signed integral is $A_0wh$ and the energy is
$A_0^2wh$. With nonzero amplitude, support is the closed rectangle. With zero
amplitude it is empty. Finite-grid sums count sample centers and need not equal
the continuous area.
<!-- /shared -->

<!-- shared:spectrum -->
## Separability

At zero rotation this function is the product of two midpoint-valued 1D rectangles,
with the amplitude assigned to one factor. It remains separable in its
rotated principal axes. A rotated rectangle generally is not separable along
the original x and y axes. Separability of the input does not mean that every
possible operation on it can be performed independently on its factors.

## Fourier Transform

Using frequencies in cycles per coordinate unit and the continuous kernel
$e^{-2\pi\mathrm{i}(x\xi+y\eta)}$,

```math
F(\xi,\eta)=A_0wh\,\operatorname{sinc}_N(w\xi')\,
\operatorname{sinc}_N(h\eta')\,e^{-2\pi\mathrm{i}(x_0\xi+y_0\eta)},
```

where $\xi'=\xi\cos\theta+\eta\sin\theta$,
$\eta'=-\xi\sin\theta+\eta\cos\theta$, and
$`\operatorname{sinc}_N(t)=\sin(\pi t)/(\pi t)`$ with value 1 at zero.
If using the unnormalized sinc form, its arguments are $\pi w\xi'$ and
$\pi h\eta'$ instead. This is the amplitude transform. Diffraction intensity
is proportional to its squared magnitude.

Finite FFTs include sampling, truncation and the chosen normalization. They
are not exact continuous sinc curves at arbitrary aperture widths.
<!-- /shared -->

See the [Rectangular Aperture (RECT 2D) implementation](../src/signals/generators2d/apertures.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=rect-aperture) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:rect-aperture). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
