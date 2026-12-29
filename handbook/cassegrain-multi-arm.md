# Cassegrain Multi-Arm

<!-- Generated from Chirplet article metadata -->

## Summary

Radially arranged annular (Cassegrain) apertures; models sparse telescope arrays with central obscuration.

```math
f(x,y)=A_0 \max_{k,n} \mathbf{1}_{d_{kn}\le r_o}\,\mathbf{1}_{r_i=0\;\mathrm{or}\;d_{kn}\gt r_i}
```

## Parameters

- **Amplitude** ($A_0$) — Amplitude of the annular apertures
- **Center X** ($x_0$) — Horizontal center of the pattern
- **Center Y** ($y_0$) — Vertical center of the pattern
- **Outer Radius** ($r_o$) — Outer radius of each Cassegrain aperture
- **Inner Radius** ($r_i$) — Inner radius (central obscuration) of each aperture
- **Spacing** ($s$) — Radial spacing between apertures on each arm
- **Number of Arms** ($N_{arms}$) — Number of radial arms in the pattern
- **Apertures per Arm** ($N_{ap}$) — Number of apertures along each arm
- **Rotation** ($\theta$) — Rotation angle of the arm pattern (counterclockwise positive)

---

<!-- End generated reference -->

<!-- shared:example -->
## Can another opening transmit light through the center of a ring?

Place two annular openings on one arm. Give each ring outer radius 3
and inner radius 1. Use spacing 2 and start the arm at $(0,2)$. Its
first ring is centered at $(0,0)$ and its second at $(0,-2)$. Use unit
amplitude and zero rotation.

| x | y | Amplitude |
| --- | --- | --- |
| 0 | 0 | 1 |
| 0 | -1 | 0 |
| 1 | -1 | 1 |
| 0 | -2 | 1 |

Each center lies two units from the other center, inside the other
ring. Halfway between them, the distances are both 1. Both openings
exclude their inner edges, leaving that point dark. At $(1,-1)$ both
distances are $\sqrt{2}$ and the openings overlap.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'cassegrain-multi-arm', rows: 16, cols: 16,
  params: { numArms: 1, numApertures: 2, spacing: 2, outerRadius: 3, innerRadius: 1, centerY: 2 }
})
const points = [[0, 0], [0, -1], [1, -1], [0, -2]]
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

## Annular union

For $0\lt r_i\le r_o$, the signal is

```math
f(x,y)=A_0\max_{k,n}\mathbf{1}_{r_i\lt d_{kn}\le r_o}.
```

When $r_i=0$, omit the strict lower bound to fill each disk, including its center. Equal inner and outer radii give an empty aperture.
The outer edge is included and the inner edge is removed. These are binary sampled
boundaries, unlike the half-height edges of the separate Cassegrain function.

The **union** of the rings transmits the amplitude once wherever they overlap. A point
inside one aperture's central hole can still be lit by another aperture's ring.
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

See the [Cassegrain Multi-Arm implementation](../src/signals/generators2d/multiArm.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=cassegrain-multi-arm) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:cassegrain-multi-arm). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
