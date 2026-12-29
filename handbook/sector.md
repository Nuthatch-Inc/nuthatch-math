# Sector (Pie Slice)

<!-- Generated from Chirplet article metadata -->

## Summary

A closed circular wedge with a configurable diameter, orientation and angular width.

```math
f(x,y)=A_0\,\mathbf{1}_{r\le d/2}\,\mathbf{1}_{r=0\;\mathrm{or}\;|\operatorname{wrap}(\theta-\theta_0)|\le\Delta\theta/2}
```

## Parameters

- **Amplitude** ($A_0$) — Signed value inside the wedge, including its boundaries
- **Center X** ($x_0$) — Horizontal position of the wedge vertex
- **Center Y** ($y_0$) — Vertical position of the wedge vertex
- **Diameter** ($d$) — Diameter of the enclosing disk; the outer radius is d/2
- **Center Angle** ($\theta_0$) — Central azimuth measured from positive x
- **Angular Width** ($\Delta\theta$) — Full opening angle, greater than zero and at most 2π radians

## Properties

- Includes its vertex for every orientation
- Includes radial and angular boundaries at full amplitude
- Angular distance wraps across the negative x axis
- Continuous area: angular width times diameter squared divided by 8

---

<!-- End generated reference -->

<!-- shared:example -->
## Which points belong to a wedge that crosses the angle discontinuity?

Center a 90° sector on the negative horizontal axis. Choose diameter
8, amplitude 1 and vertex $(0,0)$. A point just above the axis has
an angle near $\pi$ and one just below has an angle near $-\pi$.

| x | y | Amplitude |
| --- | --- | --- |
| 0 | 0 | 1 |
| -3 | 1 | 1 |
| -3 | -1 | 1 |
| -1 | 2 | 0 |
| -4 | 0 | 1 |
| -4 | 1 | 0 |

The angle difference wraps into $[-\pi,\pi]$ before the width
test. For this wedge, an equivalent test is $x\le0$, $|y|\le -x$
and $x^2+y^2\le16$. The vertex and the point $(-4,0)$ belong to
the sector. The point $(-4,1)$ misses the disk even though its
angle falls inside the wedge.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'sector', rows: 16, cols: 16,
  params: { width: 8, centerAngle: Math.PI, angularWidth: Math.PI / 2 }
})
const points = [[0, 0], [-3, 1], [-3, -1], [-1, 2], [-4, 0], [-4, 1]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Amplitude: real[i] }
}))
```

<!-- shared:definition -->
## Definition

The **sector** is the closed wedge cut from a disk of diameter $d$.
Its vertex is $(x_0,y_0)$. Define

$$r=\sqrt{(x-x_0)^2+(y-y_0)^2},\qquad
\theta=\operatorname{atan2}(y-y_0,x-x_0)\quad(r>0).$$

Let $\operatorname{wrap}$ choose the equivalent angle in $[-\pi,\pi]$.
The sampled value is

```math
f(x,y)=\begin{cases}
A_0 & r=0,\\ A_0 & 0<r\le d/2\ \text{and}\ |\operatorname{wrap}(\theta-\theta_0)|\le\Delta\theta/2,\\ 0 & \text{otherwise}.
\end{cases}
```

The vertex has no unique angle, but belongs to the wedge at every orientation.
Wrapping means a sector centered at $\pi$ extends on both sides of the negative
$x$ axis. Positive angles follow the signal's coordinate axes. Changing the
image's Y-axis convention changes how that orientation appears on screen.

Diameter must be positive and $0<\Delta\theta\le2\pi$. The initial opening angle
is $\pi/2$ (90°), centered at zero. All boundaries have full amplitude.
This is a hard sampled mask, without smoothing or pixel-area integration.
A narrow wedge can miss grid samples, and ordinary floating-point rounding can
change membership extremely close to an edge.

## Area and Special Cases

The continuous area is the disk area times the fraction of a full circle.

$$\mathcal A=\frac{\Delta\theta}{2\pi}\frac{\pi d^2}{4}
=\frac{\Delta\theta d^2}{8}.$$

The continuous integral of the signal is $A_0\mathcal A$. A finite sampled sum
need not equal this integral, especially for small, narrow or cropped sectors.
There is no area normalization.

- **Half disk.** $\Delta\theta=\pi$. Center angle zero gives the closed right half.
- **Quarter disk.** $\Delta\theta=\pi/2$. Center angle $\pi/4$ gives the first quadrant.
- **Full disk.** $\Delta\theta=2\pi$. Orientation has no effect.

A full Sector and Cylinder have the same disk interior, but differ exactly on
the circumference. Sector uses full amplitude, while Cylinder uses half
amplitude. Therefore a product of the midpoint-valued CYL and RECT functions is
only a shorthand away from boundaries.

## Complement and Uses

Subtract a unit-amplitude sector from the **closed, unit-amplitude full disk**
to select the rest of that disk. Shared boundary samples then belong only to
the original sector. Using Cylinder for this subtraction introduces its
half-amplitude circumference convention instead.

Sectors can illustrate directional masks, angular windows and restricted
apertures. To simulate beam steering or propagation, combine the mask
with a field and the appropriate propagation operations.
<!-- /shared -->

See the [Sector (Pie Slice) implementation](../src/signals/generators2d/polar.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=sector) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:sector). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
