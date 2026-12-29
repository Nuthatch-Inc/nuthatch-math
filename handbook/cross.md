# CROSS Function

<!-- Generated from Chirplet article metadata -->

## Summary

Two perpendicular finite-width lines, combined without brightening the intersection. Used in calibration and alignment.

$$
f(x,y)=A_0\max(c_\Delta(|x'|),c_\Delta(|y'|))
$$

## Parameters

- **Amplitude** ($A_0$) — Peak value along the lines
- **Center X** ($x_0$) — Horizontal position of cross center
- **Center Y** ($y_0$) — Vertical position of cross center
- **Rotation** ($\phi$) — Azimuth angle to rotate the cross (radians)
- **Thickness** ($\Delta$) — Line width in pixels
- **Smooth Edge** ($smooth$) — When enabled, applies a 1-pixel smoothstep transition at the line edges for antialiasing

## Properties

- The two strips follow perpendicular lines through the chosen center
- Single amplitude at the intersection; line coverages combine by maximum
- Finite sampled sum depends on thickness and image cropping
- Four-fold rotational symmetry

---

<!-- End generated reference -->

<!-- shared:example -->
## How does a negative cross behave at the intersection?

Center a cross at the origin, with one horizontal and one vertical
strip. Choose amplitude $-3$ and thickness 1 with hard edges. Check
the point where the strips meet and the nearby diagonal sample.

| x | y | Amplitude |
| --- | --- | --- |
| 0 | 0 | -3 |
| 1 | 0 | -3 |
| 0 | 1 | -3 |
| 1 | 1 | 0 |

At the intersection both distances to an axis are zero. Each strip
covers the sample, so the maximum coverage is 1. The amplitude
multiplies this coverage once. At $(1,1)$ both distances exceed the
half-width of $1/2$ and the value is zero. Adding independent strips
would give $-6$ at the center.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'cross', rows: 16, cols: 16,
  params: { amplitude: -3, thickness: 1, smoothEdge: false }
})
const points = [[0, 0], [1, 0], [0, 1], [1, 1]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Amplitude: real[i] }
}))
```

<!-- shared:definition -->
## Definition

The ideal CROSS is often written as the sum of two orthogonal line distributions.

$$
CROSS[x,y] = \delta[x] \cdot 1[y] + \delta[y] \cdot 1[x]
$$

The generator samples a finite-width **union** of the lines. Their coverages combine
by maximum before multiplying by $A_0$, so the intersection keeps the same
amplitude as either fully covered arm. This applies with and without smoothing,
and for negative amplitudes.

## Rotated CROSS

In rotated coordinates the ideal cross is

$$
CROSS_\phi[x,y] = \delta[\underline{\mathbf{r}} \bullet \underline{\hat{\mathbf{p}}}] \cdot 1[\underline{\mathbf{r}} \bullet \underline{\hat{\mathbf{p}}}^{\perp}] + \delta[\underline{\mathbf{r}} \bullet \underline{\hat{\mathbf{p}}}^{\perp}] \cdot 1[\underline{\mathbf{r}} \bullet \underline{\hat{\mathbf{p}}}]
$$

where $\underline{\hat{\mathbf{p}}} = (\cos\phi, \sin\phi)$ is the unit vector at azimuth $\phi$.

For the sampled cross, $x'=(x-x_0)\cos\phi+(y-y_0)\sin\phi$
and $y'=-(x-x_0)\sin\phi+(y-y_0)\cos\phi$. The coverage function
$c_\Delta$ equals 1 within a half-thickness of the arm and 0 outside
for a hard edge. Smoothing replaces the step with a cubic transition
across one sample spacing.

## Translated CROSS

For a cross centered at $(x_0, y_0)$ the corresponding expression is

$$
CROSS[x-x_0, y-y_0] = \delta[x-x_0] \cdot 1[y] + \delta[y-y_0] \cdot 1[x]
$$

## Volume

The ideal full-plane distribution has infinite total mass.

```math
\iint_{-\infty}^{+\infty} CROSS[x,y] \, dx\,dy = \infty
```
<!-- /shared -->

See the [CROSS Function implementation](../src/signals/generators2d/delta.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=cross) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:cross). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
