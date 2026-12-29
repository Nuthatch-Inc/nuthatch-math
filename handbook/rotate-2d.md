# Rotate

<!-- Generated from Chirplet article metadata -->

## Summary

Rotate turns an image through a specified angle. Interpolation determines the output values when a position falls between input pixels.

```math
R_\theta(f)(x,y) = f(x\cos\theta + y\sin\theta,\; -x\sin\theta + y\cos\theta)
```

## Parameters

- **Angle (°)** ($\theta$) — The editor accepts −360° to 360°. Positive angles turn the image counterclockwise.
- **Interpolation** — Interpolation method: Bilinear or Bicubic.

## Properties

- Rotation is around the central screen sample
- Applied independently to real and imaginary channels
- Interpolation can blend exterior zeros with edge pixels
- Identity fast path for 0° or multiples of 360°

---

<!-- End generated reference -->

<!-- shared:example -->
## Which source location contributes to a rotated pixel?

Follow the output sample one unit right of the rotation pivot.
For a counterclockwise turn, trace this point **clockwise** through
the chosen angle to find its source. Use positive $y$ upward.

| Degrees | Source x | Source y |
| --- | --- | --- |
| 0 | 1.000000 | 0.000000 |
| 45 | 0.707107 | -0.707107 |
| 90 | 0.000000 | -1.000000 |
| 180 | -1.000000 | 0.000000 |

The input position is $(\cos\theta,-\sin\theta)$. A 90° rotation
takes a point from below the pivot to its right. At 45° both source
coordinates fall between grid samples, so the output value depends
on interpolation. The distance from this source location to the pivot
remains 1 at every angle.
<!-- /shared -->

## Run the example

The [matrix helper](../src/signals/affineCoordinates2D.js) takes radians.
Negating the angle gives the inverse rotation. The first column of
its linear part is the result of multiplying by $(1,0)$. This example
checks source positions. Sampling the raster with the full array
operation also requires OpenCV.js.

```js
import { composeAffineMatrix2D } from '@nuthatch/math/signals/affineCoordinates2D.js'

console.table([0, 45, 90, 180].map(Degrees => {
  const rotation = -Degrees * Math.PI / 180
  const [a, , , c] = composeAffineMatrix2D({ rotation })
  return { Degrees, 'Source x': a, 'Source y': c }
}))
```

<!-- shared:definition -->
## Mathematical Definition

Measure $x$ to the right and $y$ upward from the pivot. To turn the
pattern counterclockwise by $\theta$, trace each output position back
through a clockwise turn of $\theta$ to find its input value.

```math
R_\theta(f)(x,y) = f\!\left(x\cos\theta + y\sin\theta,\; -x\sin\theta + y\cos\theta\right)
```

The pivot is the central screen sample, in column $\lfloor N_x/2\rfloor$
and row $\lfloor N_y/2\rfloor$ counting from zero at the top left.
It stays there when the labels switch between centered and corner indexing. For
even dimensions this sample differs from the geometric midpoint between pixels.
The output keeps its dimensions. The frame crops any content that turns
past an edge.
<!-- /shared -->

<!-- shared:interpolation -->
## What happens between pixels?

The formula above often leads to a position between input samples.
**Bilinear** uses the two nearest rows and the two nearest columns.
**Bicubic** uses four rows and four columns. Both methods calculate
how much each sample contributes from its distance to that position.
The sampler uses the same weights for the real and imaginary parts.

A sample outside the input frame contributes zero. A point near an
edge can therefore become dimmer as you turn the image. At 0°, 360°
or −360°, every sample keeps its original value.
<!-- /shared -->

See the [Rotate implementation](../src/operations2d/unary/Rotate2DOp.js) and the [2D operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=rotate-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:rotate). Equations last checked by GPT-6.3 Astra Max on 2026-12-27. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
