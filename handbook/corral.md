# CORRAL Function

<!-- Generated from Chirplet article metadata -->

## Summary

A finite-thickness rectangular outline, with single-amplitude corners. The ideal perimeter distribution relates to rectangular-aperture edges.

$$
f(x,y)=A_0\max(c_{\mathrm{LR}},c_{\mathrm{TB}})
$$

## Parameters

- **Amplitude** ($A_0$) — Signed value at full wall coverage
- **Center X** ($x_0$) — Horizontal position of corral center
- **Center Y** ($y_0$) — Vertical position of corral center
- **Width** ($a$) — Horizontal extent of the corral
- **Height** ($b$) — Vertical extent of the corral
- **Rotation** ($\phi$) — Rotation angle for the corral (radians)
- **Thickness** ($\Delta$) — Wall width in pixels
- **Smooth Edge** ($smooth$) — When enabled, applies a 1-pixel smoothstep transition at the wall edges for antialiasing

## Properties

- Four wall centerlines form a rectangle
- Corners retain single amplitude; wall coverages combine by maximum
- Total arc length: $2a + 2b$ (perimeter)
- All walls have the same sign. Differentiating a rectangle gives opposite signs at opposite edges.

---

<!-- End generated reference -->

<!-- shared:example -->
## Do overlapping walls make the corners brighter?

Use a rectangular frame with side centerlines at $x=\pm2$ and
$y=\pm1$. Give each wall thickness 1 and amplitude 2. Turn off
smoothing and compare a corner with an interior point of either wall.

| x | y | Amplitude |
| --- | --- | --- |
| 0 | 0 | 0 |
| 0 | 1 | 2 |
| 2 | 0 | 2 |
| 2 | 1 | 2 |
| 3 | 1 | 0 |

The top wall and right wall both cover $(2,1)$. Taking the larger of
the two coverages gives 1. Multiplication by 2 therefore gives the
same value as on the rest of either wall. At $(3,1)$ the sample lies
beyond the end of the top wall and outside the right wall.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'corral', rows: 16, cols: 16,
  params: { width: 4, height: 2, thickness: 1, amplitude: 2, smoothEdge: false }
})
const points = [[0, 0], [0, 1], [2, 0], [2, 1], [3, 1]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Amplitude: real[i] }
}))
```

<!-- shared:definition -->
## Definition

The generator samples the union of four finite-thickness wall segments. Width and
height locate their centerlines. Thickness extends to either side. Coverages
combine by maximum, then multiply by the signed amplitude. Thus the corners
are not twice as bright as the walls.

The corresponding **ideal perimeter distribution** has the form

$$
CORRAL\left[\frac{x}{a},\frac{y}{b}\right] = \delta\left[|x|-\frac{a}{2}\right]\cdot RECT\left[\frac{y}{b}\right] + RECT\left[\frac{x}{a}\right]\cdot\delta\left[|y|-\frac{b}{2}\right]
$$

The two pairs of walls meet at the corners.

- The **vertical walls** are two line deltas at $x = \pm a/2$, extending from $y = -b/2$ to $y = +b/2$
- The **horizontal walls** are two line deltas at $y = \pm b/2$, extending from $x = -a/2$ to $x = +a/2$

## Structure

The CORRAL traces out the **boundary** of a centered rectangle.

```
     ←——————— a ———————→
     ■━━━━━━━━━━━━━━━━━■  ↑
     ┃                 ┃  │
     ┃                 ┃  b
     ┃                 ┃  │
     ■━━━━━━━━━━━━━━━━━■  ↓
```

The rendering uses single amplitude on fully covered sides and corners. In the
ideal continuous perimeter measure, individual corners have zero arc length
and contribute no additional point masses.

## Expanded Form

$$
\delta\left[|x|-\frac a2\right] = \delta\left[x-\frac{a}{2}\right] + \delta\left[x+\frac{a}{2}\right]
$$

So the 2D CORRAL has the form

$$
CORRAL\left[\frac{x}{a},\frac{y}{b}\right] = \left(\delta\left[x-\frac{a}{2}\right] + \delta\left[x+\frac{a}{2}\right]\right) RECT\left[\frac{y}{b}\right] + RECT\left[\frac{x}{a}\right]\left(\delta\left[y-\frac{b}{2}\right] + \delta\left[y+\frac{b}{2}\right]\right)
$$

## Relation to RECT

The distributional derivative of RECT has oppositely signed edges.

$$
\frac{\partial}{\partial x}\left(RECT\left[\frac{x}{a}\right]\right) = \delta\left[x + \frac{a}{2}\right] - \delta\left[x - \frac{a}{2}\right]
$$

CORRAL uses the same boundary locations with equal-sign walls.

## Volume

The ideal unit-line-density perimeter distribution has integral

```math
\iint_{-\infty}^{+\infty} CORRAL\left[\frac{x}{a},\frac{y}{b}\right] dx\,dy = 2(a + b)
```
<!-- /shared -->

See the [CORRAL Function implementation](../src/signals/generators2d/delta.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=corral) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:corral). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
