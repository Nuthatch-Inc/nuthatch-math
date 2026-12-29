# Radial Delta (Spoke)

<!-- Generated from Chirplet article metadata -->

## Summary

Finite-length spokes with fixed angular thickness. The ideal angular delta and unit-line-density ray distributions are different mathematical limits.

$$
f(r,\theta)=A_0\max_{0\le k\lt N}c_k(r,\theta),\quad 0.5\le r\le R
$$

## Parameters

- **Amplitude** ($A_0$) — Signed value of fully covered samples; not integral weight
- **Center X** ($x_0$) — Horizontal spoke center
- **Center Y** ($y_0$) — Vertical spoke center
- **Number of Spokes** ($N$) — Whole number of equally spaced spokes (1 to 36)
- **Rotation** ($\theta_0$) — Direction of the first spoke (radians)
- **Radius** ($R$) — Outer extent of the spokes in pixels
- **Thickness** ($\Delta\theta$) — Angular thickness of each spoke (radians)
- **Smooth Edge** ($smooth$) — One-coordinate-unit smooth edge transition (default: on)

## Properties

- Spokes extend from radius 0.5 to R; the central half-pixel disk is excluded
- Physical spoke width grows with radius because angular thickness is fixed
- No $1/r$ amplitude falloff or normalization
- Overlapping spoke coverages combine by maximum

---

<!-- End generated reference -->

<!-- shared:example -->
## Why can a point one pixel above a spoke enter it farther from the center?

Give one spoke a total angular width of 0.5 radians and radius 6.
Point it along positive $x$ and use a hard edge. Follow the row $y=1$
as the horizontal distance increases.

| x | y | Amplitude |
| --- | --- | --- |
| 3 | 1 | 0 |
| 4 | 1 | 1 |
| 5 | 1 | 1 |
| 6 | 1 | 0 |

The angular distance is $\arctan(1/x)$ for positive $x$.
At $x=3$ the angle is about 0.322 radians, outside the half-width
of 0.25. At $x=4$ it is about 0.245 radians, just inside. The angle
continues to decrease, but $(6,1)$ lies beyond the radial cutoff
because $\sqrt{37}\gt6$.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'radial-delta', rows: 16, cols: 16,
  params: { numSpokes: 1, radius: 6, thickness: 0.5, smoothEdge: false }
})
const points = [[3, 1], [4, 1], [5, 1], [6, 1]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Amplitude: real[i] }
}))
```

<!-- shared:definition -->
## Definition

The generator draws $N$ spokes at angles $\theta_0+2\pi k/N$, measured about
$(x_0,y_0)$. At a point with radius $r$, it finds the smallest wrapped angular
distance $d_\theta$ to a spoke. With smoothing off, its value is $A_0$ when
$0.5\le r\le R$ and $d_\theta\le\Delta\theta/2$, and zero otherwise.

With smoothing enabled, angular distance is converted to arc distance
$d=r d_\theta$ and half-width $w=r\Delta\theta/2$. Coverage is
$1-\mathrm{smoothstep}(w-0.5,w+0.5,d)$, multiplied by $A_0$.
The center exclusion and radius cutoff remain. This rule smooths the edges by
distance without integrating over a pixel. The generator does not apply delta normalization.
In the sampled formula, $c_k$ is the coverage of spoke $k$ by that rule.
The signal is zero outside the stated radial interval.
<!-- /shared -->

<!-- shared:ideal -->
## Ideal Angular Delta

The **radial delta** (or **spoke**) is a delta function in the angular direction.

$$
f(r, \theta) = \delta_{2\pi}(\theta - \theta_0) \cdot 1[r],\qquad r\gt0
$$

The periodic delta selects the ray at angle $\theta_0$, including angles
that differ from $\theta_0$ by a whole number of turns.

## Cartesian Form

For a spoke along the positive $x$-axis ($\theta_0 = 0$),

```math
\delta_{2\pi}(\theta) = r\,\delta(y)\,STEP(x),\qquad r\gt0
```

Here $\delta_{2\pi}$ is the periodic angular delta. Near the positive x-axis,
$y\approx r\theta$, and $\delta(r\theta)=\delta(\theta)/r$.
Thus the angular delta equals **$r$ times** the unit-line-density ray. Conversely, a ray with unit weight per unit length is
$\delta_{2\pi}(\theta)/r$. These formulas exclude the coordinate singularity
at the origin. The sampled spoke uses a fixed amplitude.

This scaling follows by substitution in the
[Dirac delta's sifting identity](https://dlmf.nist.gov/1.17.E2).

## General Angle

For arbitrary $\theta_0$,

```math
\delta_{2\pi}(\theta-\theta_0)=r\,\delta(x\sin\theta_0-y\cos\theta_0)
\,STEP(x\cos\theta_0+y\sin\theta_0),\qquad r\gt0
```

## Opposite Spokes

The two directions of a full line through the origin give the sum

$$
\delta_{2\pi}(\theta - \theta_0) + \delta_{2\pi}(\theta - \theta_0 - \pi)
$$

Dividing that angular sum by $r$ gives a unit-line-density Cartesian delta
for $r\gt0$. The angular sum itself carries a radius-dependent line density.

## Sifting Property

The ideal angular delta selects an angle when integrated with respect to
$d\theta$.

```math
\int_0^{2\pi} f(r,\theta)\delta_{2\pi}(\theta-\theta_0)\,d\theta=f(r,\theta_0)
```

An area integral instead uses $`r\,dr\,d\theta`$, so
$`\int\!\int f(r,\theta)\delta_{2\pi}(\theta-\theta_0)r\,dr\,d\theta =\int_0^\infty r f(r,\theta_0)\,dr`$.
The extra $r$ is why angular and unit-line-density deltas must be distinguished.
<!-- /shared -->

See the [Radial Delta (Spoke) implementation](../src/signals/generators2d/radialDelta.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=radial-delta) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:radial-delta). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
