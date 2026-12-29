# Lenslet Array

<!-- Generated from Chirplet article metadata -->

## Summary

Circular or square thin-lens apertures on a square grid, or circular lenslets in hexagonal packing.

```math
t(x,y)=A_\eta(x,y)\exp\!\left[-\mathrm{i}\,\frac{\pi(\Delta x)^2}{\lambda f_l}\left((x-c_x)^2+(y-c_y)^2\right)\right]
```

## Parameters

- **Configuration** — Circular · square grid (default), Circular · hexagonal packing, or Square apertures on a square grid.
- **Lenslet Pitch** ($p$) — Positive nearest-neighbor center spacing in pixels; default 16. Hexagonal rows are spaced √3/2 times this pitch and alternate rows are offset by half a pitch.
- **Lenslet Focal Length** ($f_l$) — Finite nonzero focal length in metres; default 0.05. Positive converges; negative diverges.
- **Fill Factor** ($\eta$) — Circular diameter or square side length divided by pitch, from 0 to 1; default 0.9. This is a linear fraction, not an area fraction; zero blocks the entire field.
- **Wavelength** ($\lambda$) — Positive finite illumination wavelength in metres; default 5e-7.
- **Pixel Pitch** ($\Delta x$) — Positive finite metres per pixel coordinate, equal on both axes; default 1e-5.

---

<!-- End generated reference -->

<!-- shared:example -->
## Why does the field vanish between neighboring lenslets?

Arrange circular lenslets on a square grid with pitch 8 pixels.
Set the linear fill factor to $1/2$. Follow $y=4$, the row through
the centers at $(-4,4)$ and $(4,4)$. Examine the magnitude to isolate
the aperture from the lens phase.

| x | y | Magnitude |
| --- | --- | --- |
| -4 | 4 | 1.000000 |
| -2 | 4 | 1.000000 |
| 0 | 4 | 0 |
| 2 | 4 | 1.000000 |
| 4 | 4 | 1.000000 |

Each circle has diameter $8/2=4$ and radius 2. Its boundary
transmits fully. The midpoint $(0,4)$ lies four pixels from either
center, outside both apertures. A linear fill factor of $1/2$
therefore covers only $\pi(2)^2/8^2=\pi/16$ of each continuous square
cell. Counting samples gives a different fraction near the boundary.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real, imag } = generate2D({
  type: 'lenslet-array', rows: 16, cols: 16,
  params: { configuration: 'circular-square', lensletPitch: 8, fillFactor: 0.5 }
})
const points = [[-4, 4], [-2, 4], [0, 4], [2, 4], [4, 4]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Magnitude: Math.hypot(real[i], imag[i]) }
}))
```

<!-- shared:definition -->
## Formula

Coordinates $x,y$ and lenslet pitch $p$ are measured in pixels. For the square
grid, lenslet centers are

$$(c_x,c_y)=((m+\tfrac12)p,(n+\tfrac12)p),\qquad m,n\in\mathbb Z.$$

For hexagonal packing, let $`h=\sqrt3\,p/2`$. The centers are

$$(c_x,c_y)=\left([m+\tfrac12+\tfrac12(n\bmod2)]p,(n+\tfrac12)h\right).$$

Here $n\bmod2$ is zero for even rows and one for odd rows, including negative
row indices. Each center has six nearest neighbors at distance $p$. At each
sample use the **nearest center in the two-dimensional lattice**. The origin is
between lenslets. Changing the coordinate origin changes which cells are visible.

Let $u=x-c_x$, $v=y-c_y$, and $a=\eta p/2$. For $0\lt\eta\leq1$,

```math
A_\eta(x,y)=\begin{cases}
1,&u^2+v^2\leq a^2\quad\text{(circular apertures)},\\ 0,&\text{otherwise},
\end{cases}
```

or, for square apertures, use $\max(|u|,|v|)\leq a$ instead. When $\eta=0$,
$A_0=0$ everywhere. Positive-width aperture edges transmit fully in the sampled
mask. At full fill, adjacent circular apertures touch. The intervening gaps remain
opaque. A sample shared by touching apertures transmits once.

Each active aperture uses the [Thin Lens](thin-lens.md) phase.

```math
t(x,y)=A_\eta(x,y)\exp\!\left[-\mathrm{i}\,
\frac{\pi(\Delta x)^2(u^2+v^2)}{\lambda f_l}\right].
```
<!-- /shared -->

<!-- shared:fill -->
The mask has unit magnitude inside
an aperture and zero outside. Reversing the sign of $f_l$ conjugates the
complex mask, reversing the phase inside each aperture.

The fill factor is a **linear** fraction. The circular diameter or square side
length equals $\eta p$. The continuous active area fractions depend on the layout.

| Configuration | Active area fraction |
| --- | --- |
| Circular · square grid | $\pi\eta^2/4$ |
| Circular · hexagonal packing | $\pi\eta^2/(2\sqrt3)$ |
| Square apertures | $\eta^2$ |

A finite sampled field only approximates these fractions, especially for small
apertures, samples exactly on edges, and partially visible boundary cells.
<!-- /shared -->

<!-- shared:sampling -->
## Sampling and Physical Limits

This model uses an ideal paraxial phase mask with circular or square pupils.
It omits refraction at individual lens surfaces. Sample the quadratic phase finely enough to resolve its changes
within each cell, and use adequate padding and field of view when propagating.
A finite aperture produces a diffraction spot. Strong
aberration, spot overlap and nonuniform illumination can complicate centroid
interpretation.

The lens phase convention follows the [Fourier Optics chapter by Konijnenberg,
Adam and Urbach](https://phys.libretexts.org/Bookshelves/Optics/BSc_Optics_%28Konijnenberg_Adam_and_Urbach%29/06%3A_Scalar_diffraction_optics/6.09%3A_Fourier_Optics).
<!-- /shared -->

See the [Lenslet Array implementation](../src/signals/generators2d/optics/opticsGenerators.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=lenslet-array) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:lenslet-array). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
