# Cylinder (CYL)

<!-- Generated from Chirplet article metadata -->

## Summary

Circular aperture function; constant amplitude inside a disk, zero outside

```math
A_0 \cdot CYL\left(\frac{r}{d_0}\right) = \begin{cases}
A_0 & \text{if } r \lt \frac{d_0}{2} \\[4pt]
\frac{A_0}{2} & \text{if } r = \frac{d_0}{2} \\[4pt]
0 & \text{if } r \gt \frac{d_0}{2}
\end{cases}
```

## Parameters

- **Amplitude** ($A_0$) — Amplitude inside the aperture
- **Center X** ($x_0$) — Horizontal center position
- **Center Y** ($y_0$) — Vertical center position
- **Diameter** ($d_0$) — Diameter of the circular aperture

---

<!-- End generated reference -->

<!-- shared:example -->
## How can you recognize a circular edge on a square grid?

Take a unit-amplitude disk of radius 5 centered at the origin. A sample 3 steps
to the right and 4 steps up has the same distance from the center
as a sample 5 steps to the right.

| x | y | Amplitude |
| --- | --- | --- |
| 5 | 0 | 0.500000 |
| 2 | 4 | 1 |
| 3 | 4 | 0.500000 |
| 4 | 4 | 0 |

Compute $x^2+y^2$ and compare the result with 25. The two samples
with squared distance 25 lie exactly on the circle. Moving one step
to either side of $(3,4)$ gives squared distances 20 and 32, so one
neighbor lies inside and the other lies outside. The half value is a
boundary convention for point samples.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'cylinder', rows: 16, cols: 16,
  params: { width: 10 }
})
const points = [[5, 0], [2, 4], [3, 4], [4, 4]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Amplitude: real[i] }
}))
```

<!-- shared:definition -->
## Formula

```math
CYL\left(\frac{r}{d_0}\right) = \begin{cases}
1 & \text{if } r \lt \frac{d_0}{2} \\[4pt]
\frac{1}{2} & \text{if } r = \frac{d_0}{2} \\[4pt]
0 & \text{if } r \gt \frac{d_0}{2}
\end{cases}
```

where $r = \sqrt{(x - x_0)^2 + (y - y_0)^2}$ is the radial distance from the center.
The generated signal is $f(x,y)=A_0CYL(r/d_0)$, with finite amplitude and center
coordinates and positive diameter $d_0$.

## Key Properties

The cylinder function (also called **circle function** or **disk function**) is the circularly symmetric analogue of the 2D rectangle function. It has **unit amplitude** inside the disk of diameter $d_0$ and **zero amplitude** outside. At the boundary, the amplitude is defined as $\frac{1}{2}$ to maintain consistency with the 1D RECT function.

The scale parameter is the **diameter** $d_0$, twice the radius $r_0$. This follows the convention established for the 1D RECT, where the parameter represents the full width.

### Volume

The volume (integral over all space) of $CYL(r/d_0)$ is the area of the enclosed disk.

```math
\iint_{-\infty}^{+\infty} CYL\left(\frac{r}{d_0}\right) dx\,dy = \frac{\pi d_0^2}{4}
```

For a unit-diameter cylinder $CYL(r)$, the volume is $\pi/4 \approx 0.7854$, which is smaller than the unit area of $RECT[x,y]$.

### Circular Symmetry

The cylinder function varies only in the radial direction and is constant in the azimuthal direction.

$$CYL\left(\frac{r}{d_0}\right) = f_r(r) \cdot 1[\theta]$$

This means rotation about the center has no effect on the function's amplitude at any coordinate.

## Fourier Transform

The 2-D Fourier transform of the cylinder function is the circularly symmetric **sombrero** (or **besinc**) function.

```math
\mathcal{F}\left\{CYL\left(\frac{r}{d_0}\right)\right\} = \frac{d_0^2 \pi}{4} \cdot SOMB(d_0 \rho)
```

This expression is for a unit-amplitude disk centered at the origin. For the
translated, scaled signal, with frequencies $(\xi,\eta)$ in cycles per coordinate
unit and $\rho=\sqrt{\xi^2+\eta^2}$, the full result is

$$
\widehat f(\xi,\eta)=A_0\frac{\pi d_0^2}{4}
e^{-2\pi\mathrm{i}(x_0\xi+y_0\eta)}SOMB(d_0\rho).
$$

Here SOMB denotes the normalized function

$$SOMB(\rho) = \frac{2 J_1(\pi \rho)}{\pi \rho}$$

where $J_1$ is the Bessel function of the first kind, order one. The removable
value is $SOMB(0)=1$, so the zero-frequency value is the signed aperture volume
$A_0\pi d_0^2/4$. The energy is $|A_0|^2\pi d_0^2/4$.
<!-- /shared -->

See the [Cylinder (CYL) implementation](../src/signals/generators2d/apertures.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=cylinder) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:cylinder). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
