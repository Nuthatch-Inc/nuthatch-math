# Multi-Arm (Filled)

<!-- Generated from Chirplet article metadata -->

## Summary

Radially arranged circular apertures; useful for testing circularly symmetric systems and PSF uniformity.

```math
f(x,y)=A_0 \max_{k,n} \mathbf{1}_{d_{kn} \le r}
```

## Parameters

- **Amplitude** ($A_0$) — Amplitude of the circular apertures
- **Center X** ($x_0$) — Horizontal center of the pattern
- **Center Y** ($y_0$) — Vertical center of the pattern
- **Radius** ($r$) — Radius of each circular aperture
- **Spacing** ($s$) — Radial spacing between apertures on each arm
- **Number of Arms** ($N_{arms}$) — Number of radial arms in the pattern
- **Apertures per Arm** ($N_{ap}$) — Number of apertures along each arm
- **Rotation** ($\theta$) — Rotation angle of the arm pattern (counterclockwise positive)

---

<!-- End generated reference -->

<!-- shared:example -->
## What happens where two openings overlap?

Put two disks of radius 3 on the negative $y$ axis. Use one arm with
spacing 4 and two openings. Move the pattern center to $(0,4)$ so the
disk centers lie at $(0,0)$ and $(0,-4)$. Each opening transmits a field
of amplitude 1.

| x | y | Amplitude |
| --- | --- | --- |
| 0 | 0 | 1 |
| 0 | -2 | 1 |
| 0 | -4 | 1 |
| 3 | -2 | 0 |

The sample at $(0,-2)$ lies two units from both centers. Light passes
through a single mask there, so the amplitude stays at 1. Move right
to $(3,-2)$ and both distances become $\sqrt{13}$, greater than the
radius. The sample falls outside both disks.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'multi-arm', rows: 16, cols: 16,
  params: { numArms: 1, numApertures: 2, spacing: 4, radius: 3, centerY: 4 }
})
const points = [[0, 0], [0, -2], [0, -4], [3, -2]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Amplitude: real[i] }
}))
```

<!-- shared:geometry -->
## Geometry

The pattern places apertures on $K$ equally spaced radial arms. Each arm has
$N$ apertures, starting one spacing $s$ from the pattern center. The center itself has no additional aperture. With $k=0,\ldots,K-1$ and
$n=1,\ldots,N$, the centers are

$$
\alpha_k=\frac{2\pi k}{K}-\theta,\qquad
x_{kn}=x_0-ns\sin\alpha_k,\qquad
y_{kn}=y_0-ns\cos\alpha_k.
$$

Here $n$ is an ordinary integer index. At zero rotation, the first arm points
along negative mathematical $y$. Positive $\theta$ rotates the complete array
counterclockwise in mathematical coordinates. An image axis pointing downward
changes how that looks on screen.

Write the distance to an aperture center as

$$d_{kn}=\sqrt{(x-x_{kn})^2+(y-y_{kn})^2}.$$

## Filled union

The signal is

```math
f(x,y)=A_0\max_{k,n}\mathbf{1}_{d_{kn}\le r}.
```

A point belongs to the pattern when at least one disk contains it. Overlapping
disks transmit the amplitude once. Each disk includes its edge.
This binary convention differs from the half-height boundary of the separate
Cylinder function.
<!-- /shared -->

<!-- shared:spectrum -->
## Optical interpretation

This is a simple pupil-mask model of an array of openings. It is useful for
exploring diffraction and how aperture placement affects the array spectrum.
Modeling a full telescope would also require additional optical elements.

When the openings do not overlap, the continuous Fourier transform factors into
one aperture's transform times the sum of the phase factors from its translated
centers. A filled circular aperture has a Bessel $J_1$ (jinc/besinc) envelope.
An annulus gives the outer-disk transform minus the inner-disk transform.
Overlaps require accounting for the union, so simply summing all translated
aperture spectra is no longer correct.

Because the mask is real, its Fourier magnitude is centrosymmetric. The array
geometry produces interference structure, but a fixed set of peak directions,
ring strengths or improved resolution is not guaranteed for every configuration.
Sampling and the finite grid add their own effects.
<!-- /shared -->

See the [Multi-Arm (Filled) implementation](../src/signals/generators2d/multiArm.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=multi-arm) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:multi-arm). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
