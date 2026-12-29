# E Aperture

<!-- Generated from Chirplet article metadata -->

## Summary

E-shaped aperture for resolution testing; composed of rectangular segments forming letter 'E'.

$$
E(x,y)=A_0 O(1-C+CM)
$$

## Parameters

- **Amplitude** ($A_0$) — Amplitude inside the E shape
- **Center X** ($x_0$) — Horizontal center position
- **Center Y** ($y_0$) — Vertical center position
- **Width** ($w$) — Total width of the E
- **Height** ($h$) — Total height of the E
- **Rotation** ($\theta$) — Rotation angle about the center (counterclockwise positive)

---

<!-- End generated reference -->

<!-- shared:example -->
## Where does the middle bar end?

Center the letter E in a box 10 units wide and 10 units tall. Use
unit amplitude and zero rotation. At $x=3$ compare the central bar
with the top bar. Then inspect the left side at $y=2$.

| x | y | Amplitude |
| --- | --- | --- |
| 2 | 0 | 1 |
| 3 | 0 | 0 |
| 3 | 4 | 1 |
| -1 | 2 | 0 |
| -2 | 2 | 1 |

The middle bar ends at $10/4=2.5$, between columns 2 and 3.
The top bar reaches the right edge of the box. Between these bars
the cutout begins at $x=-1$ and includes that boundary, leaving the
spine visible at $x=-2$.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'e-aperture', rows: 16, cols: 16,
  params: { width: 10, height: 10 }
})
const points = [[2, 0], [3, 0], [3, 4], [-1, 2], [-2, 2]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Amplitude: real[i] }
}))
```

<!-- shared:definition -->
## Formula

This is a binary, E-shaped aperture. Its value is $A_0$ inside the letter and
zero outside. Overlapping parts do not add extra amplitude.

Translate to the center and undo the rotation, then divide by the full width
and height.

$$
u=\frac{(x-x_0)\cos\theta+(y-y_0)\sin\theta}{w},\qquad
v=\frac{-(x-x_0)\sin\theta+(y-y_0)\cos\theta}{h}.
$$

Define three indicator functions, each equal to one when its stated condition
holds and zero otherwise.

```math
O=\mathbf{1}_{|u|\le 1/2,\ |v|\le 1/2},\qquad
C=\mathbf{1}_{-1/10\le u\le 1/2,\ |v|\le 3/10},\qquad
M=\mathbf{1}_{|u|\le 1/4,\ |v|\le 1/10}.
```

The aperture is

$$E(x,y)=A_0 O(1-C+CM).$$

$O$ is the outer box. $C$ removes a rectangle from its right side. $M$ restores
the middle bar where it intersects the cutout. The left spine is $2w/5$ wide.
The top, middle and bottom bars are each $h/5$ high, and the middle bar ends at
$u=1/4$, short of the full-width top and bottom bars. The proportions are fixed. This shape differs from a standardized eye-chart E.

## Dimensions and boundaries

Width and height must be positive. Rotation is in radians, counterclockwise in
mathematical coordinates. An image axis pointing downward changes how that
rotation looks on screen. Positive, zero and negative amplitudes scale the same
shape. Translation places the center of its outer box.

The outer box and restored middle bar include their boundaries. The removed
rectangle also includes its boundary, so that edge stays zero except where the
middle bar restores it. This binary convention does not use the half-height
edge value of the one-dimensional rectangle function.

The calculation samples the aperture at each pixel center. Narrow strokes or a rotated edge may therefore be missed or look
jagged on a coarse grid. Increase the sampling resolution to resolve them.
Near a boundary, finite coordinate precision can affect membership.

## Uses and spectrum

The asymmetric letter is useful for recognizing horizontal flips and rotations,
and for inspecting blur and sampling artifacts. The letter provides a qualitative test. To measure acuity or modulation
transfer, use a calibrated target.

Its Fourier transform combines the spectra of the rectangular regions,
including the overlap correction. Because the aperture is real-valued, the
transform obeys the Hermitian symmetry relation $`F(-f_x,-f_y)=F(f_x,f_y)^*`$. Its magnitude is
therefore centrosymmetric even though the letter itself is not. Translating
the continuous aperture changes its spectral phase. A whole-sample shift on
the grid also preserves its Fourier magnitude if the whole letter stays in
view. Cropping or sampling a shifted edge can change the magnitude. Rotating
the continuous aperture rotates its spectrum through the same angle.
<!-- /shared -->

See the [E Aperture implementation](../src/signals/generators2d/eAperture.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=e-aperture) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:e-aperture). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
