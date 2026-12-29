# Polar Separable (r/θ)

<!-- Generated from Chirplet article metadata -->

## Summary

A polar separable function is the product of two one-dimensional functions. One depends on the distance from the center and the other on the angle around it.

$$
f[r,\theta] = g[r] \cdot h[\theta]
$$

## Parameters

- **Radial Term** ($`g(r)`$) — 1D function of radius r = √(x² + y²)
- **Angular Term** ($`h(θ)`$) — 1D function of angle θ = atan2(y, x) in degrees

## Properties

- Product of radial and angular 1D functions
- Natural for circular apertures and rotation-variant patterns
- Angular input uses degrees, with its range set by the origin

---

<!-- End generated reference -->

<!-- shared:example -->
## How can a radial ramp and an angular cosine produce a horizontal ramp?

Use $g(r)=r$ as the radial factor. Give the angular cosine a period
of 360° so that $h(\theta)$ completes one cycle per turn. Compare
points at different heights in the same column.

| x | y | Product |
| --- | --- | --- |
| 3 | 0 | 3.000000 |
| 3 | 4 | 3.000000 |
| 3 | -4 | 3.000000 |
| -3 | 4 | -3.000000 |
| 0 | 0 | 0.000000 |

The product $r\cos(\pi\theta/180)$ equals $x$ when the angle is
measured in degrees. At $(3,4)$ the radius is 5 and the cosine is
$3/5$, giving 3. At the origin the radial factor vanishes, so the
chosen angle there does not affect this example. Other angular
periods generally produce a different dependence on the column.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'polar-separable', rows: 16, cols: 16,
  params: {
    rTerm: { type: 'line', params: { width: 1 } },
    thetaTerm: { type: 'cosine', params: { width: 360 } }
  }
})
const points = [[3, 0], [3, 4], [3, -4], [-3, 4], [0, 0]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Product: real[i] }
}))
```

<!-- shared:definition -->
## Definition

A polar-separable function is a product of a radial and an angular function.

$$
f(x,y)=g(r)h(\theta),\qquad r=\sqrt{x^2+y^2},\qquad
\theta=\frac{180}{\pi}\operatorname{atan2}(y,x).
$$

The radial factor uses distance from the origin in sample spacings. The angular
factor uses angle in **degrees**, so a period of 360 spans one turn.
At the origin, the generator assigns $\theta=0$. An angularly varying function can
have no unique mathematical limit there. The central sample follows
this explicit convention.

## Coordinates

Math mode has positive Y upwards. Image mode has positive Y downwards. Thus
positive angles rotate toward the top of the image in Math mode and toward the
bottom in Image mode. Radius reaches the most distant sampled corner. Rectangular images can have different X and Y extents.

A centered image uses angles in $(-180^\circ,180^\circ]$. With a corner origin, the
sampled coordinates are nonnegative and angles run from 0° to 90°. See the
[X/Y Separable](xy-separable.md) reference for the pixel-origin formulas.
<!-- /shared -->

<!-- shared:spectrum -->
## Circular symmetry and the Fourier transform

When $h(\theta)=1$, the continuous 2D Fourier transform reduces to a radial
integral. With spatial frequency radius $\rho$ and Fourier kernel
$\exp[-\mathrm{i}2\pi(\xi x+\eta y)]$,

```math
F(\rho)=2\pi\int_0^\infty g(r)J_0(2\pi\rho r)\,r\,dr.
```

This is the order-zero Hankel transform with the stated frequency convention.
A finite sampled FFT approximates continuous examples subject to sampling,
truncation and its normalization.
<!-- /shared -->

See the [Polar Separable (r/θ) implementation](../src/signals/generators2d/separable.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=polar-separable) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:polar-separable). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-28.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
