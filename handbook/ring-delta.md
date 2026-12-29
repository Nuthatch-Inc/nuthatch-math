# Ring Delta (Circular Delta)

<!-- Generated from Chirplet article metadata -->

## Summary

A finite-thickness circular ring. The ideal normalized ring delta is described separately from Chirplet's sampled rendering.

$$
f(x,y)=A_0 c_{\Delta r}(|r-r_0|),\quad r=\sqrt{(x-x_0)^2+(y-y_0)^2}
$$

## Parameters

- **Radius** ($r_0$) — Radius of the delta ring
- **Amplitude** ($A_0$) — Signed value of fully covered samples; not total ring weight
- **Center X** ($x_0$) — Horizontal ring center
- **Center Y** ($y_0$) — Vertical ring center
- **Thickness** ($\Delta r$) — Rendered ring thickness in pixels
- **Smooth Edge** ($smooth$) — Anti-aliased edge rendering (default: on)

## Properties

- Ring radius and thickness are independent
- Amplitude is not normalized by radius or thickness
- The sampled sum depends on amplitude, radius, thickness, smoothing and cropping
- Optional one-pixel smooth edge transition

---

<!-- End generated reference -->

<!-- shared:example -->
## What happens when a sampled ring is as thick as its diameter?

Set the radius to 2 pixels and the thickness to 4 pixels. Keep unit
amplitude and use hard edges. Compare the center with points on and
beyond the outer rim.

| x | y | Amplitude |
| --- | --- | --- |
| 0 | 0 | 1 |
| 2 | 0 | 1 |
| 4 | 0 | 1 |
| 4 | 1 | 0 |

The distance to the centerline is $|r-2|$. Including distances up
to 2 gives $0\le r\le4$. The inner hole closes completely, leaving a
filled disk with its boundary included. The continuous integral is
$16\pi$, whereas a discrete sum counts the lattice points in the disk.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'ring-delta', rows: 16, cols: 16,
  params: { radius: 2, thickness: 4, smoothEdge: false }
})
const points = [[0, 0], [2, 0], [4, 0], [4, 1]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Amplitude: real[i] }
}))
```

<!-- shared:definition -->
## The sampled ring

The generator samples an annulus with finite thickness $\Delta r$, signed amplitude
$A_0$, and center $(x_0,y_0)$. Let $d=|r-r_0|$ be the distance to the ring.

```math
c_{\Delta r}(d)=\begin{cases}1 & d\le\Delta r/2\\0 & d>\Delta r/2\end{cases}
```

With smoothing enabled, coverage instead uses
$1-\operatorname{smoothstep}(\Delta r/2-0.5,\Delta r/2+0.5,d)$.
This smooths the sampled edges without integrating over each pixel.
The generator does **not** divide by circumference, thickness or sampled sum.
Both radius and thickness must be positive.
<!-- /shared -->

<!-- shared:area -->
For a ring with a hard edge and thickness $\Delta r\le 2r_0$, subtract
the area of the inner disk from the area of the outer disk. The ring
covers an area of $2\pi r_0\Delta r$. Multiplying by the amplitude
$A_0$ gives the integral $2\pi A_0r_0\Delta r$. A negative amplitude
makes the integral negative. The area stays the same.

When the thickness reaches or exceeds the diameter, the hole closes.
The disk then has area $\pi(r_0+\Delta r/2)^2$. Multiply that area by
$A_0$ to get the integral. Sampling, smoothing and cropping can change
the sum of the pixel values.

## Ideal Ring Delta

The **ring delta function** concentrates a unit impulse along a circle of radius $r_0$.

$$
\delta_R(r - r_0) = \frac{1}{2\pi r_0} \delta(r - r_0)
$$

The normalization factor $1/(2\pi r_0)$ ensures unit total weight around the circumference.

The following formulas concern the **ideal distribution** and assume $r_0>0$.

## Ideal Normalization

The total weight over the plane equals 1.

```math
\iint_{-\infty}^{+\infty} \delta_R(r - r_0) \, dx\,dy = 2\pi r_0 \cdot \frac{1}{2\pi r_0} = 1
```

## Linear vs. Circumference Density

Choose the normalization according to the quantity to preserve.

### Unit Total Weight (as above)

$$
\delta_R(r - r_0) = \frac{\delta(r - r_0)}{2\pi r_0}
$$

### Unit Linear Density

```math
\tilde{\delta}_R(r - r_0) = \delta(r - r_0)
```

The second form has **higher total weight** at larger radii (weight = $2\pi r_0$).

## Connection to Cartesian Delta

Shrinking a unit-weight ideal ring to the origin gives the 2D Cartesian delta
in the distributional sense.

$$
\lim_{r_0 \to 0} \delta_R(r - r_0) = \delta[x,y]
$$

For any continuous test function, its average over the shrinking ring tends
to the value at the center. Shrinking a finite ring with fixed amplitude
and thickness is a different operation and does not preserve unit weight.

## Sifting Property

The ring delta extracts the **circular average** of a function.

```math
\int_0^{2\pi}\!\int_0^\infty f(r,\theta)\delta_R(r-r_0)r\,dr\,d\theta
=\frac{1}{2\pi}\int_0^{2\pi}f(r_0,\theta)\,d\theta
```

This gives the mean value of $f$ around the circle of radius $r_0$.

## Fourier Transform

For an ideal unit-weight ring centered at the origin, the 2D Fourier
transform is a $J_0$ Bessel function.

```math
\mathcal{F}\{\delta_R(r - r_0)\} = J_0(2\pi r_0 \rho)
```

Here $\rho = \sqrt{\xi^2 + \eta^2}$ is frequency in cycles per coordinate unit.
Moving the center to $(x_0,y_0)$ multiplies the transform by
$e^{-2\pi\mathrm{i}(x_0\xi+y_0\eta)}$.
A finite hard annulus with a hole transforms to a difference of two area-scaled
SOMB functions, one per bounding disk. The normalized thin-annulus limit tends
to this $J_0$ formula. Actual sampled FFTs also include finite-grid effects.
<!-- /shared -->

See the [Ring Delta (Circular Delta) implementation](../src/signals/generators2d/polar.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=ring-delta) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:ring-delta). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
