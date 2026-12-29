# Affine Transform

<!-- Generated from Chirplet article metadata -->

## Summary

General 2D affine transformation combining rotation, scale, shear, and translation into a single operation.

$$
\mathbf{x}' = \mathbf{c} + L(\mathbf{x}-\mathbf{c}) + \mathbf{t}, \quad L=R(\theta)\mathrm{Sh}S
$$

## Parameters

- **Translate X** ($t_x$) — Horizontal translation in pixels.
- **Translate Y** ($t_y$) — Vertical translation in pixels; positive values move upward.
- **Scale X** ($s_x$) — Horizontal scale factor (min 0.01).
- **Scale Y** ($s_y$) — Vertical scale factor (min 0.01).
- **Shear X** ($k_x$) — Horizontal shear factor.
- **Shear Y** ($k_y$) — Vertical shear factor.
- **Rotation** ($\theta$) — Rotation angle in radians; positive values rotate counterclockwise.
- **Amplitude** ($A$) — Output amplitude scale factor (min 0).
- **Interpolation** — Interpolation method: Bilinear or Bicubic.

## Properties

- A nonsingular affine map preserves parallel lines before cropping
- Geometric scale, shear, rotation, then translation
- Applied independently to real and imaginary channels
- Identity fast path when all parameters are at defaults

---

<!-- End generated reference -->

<!-- shared:example -->
## Where does a unit square go when you stretch, shear, turn and translate it?

Measure offsets from the pivot with positive $y$ pointing up.
Double the horizontal scale, shear horizontally by half the vertical
coordinate and rotate counterclockwise by $\pi/2$ radians. Finally,
translate one unit right and one unit down.

| x | y | New x | New y |
| --- | --- | --- | --- |
| 0 | 0 | 1 | -1 |
| 1 | 0 | 1 | 1 |
| 0 | 1 | 0 | -0.500000 |
| 1 | 1 | 0 | 1.500000 |

The first two steps give $(2x+y/2,y)$. A quarter turn exchanges
the components and negates the new horizontal one. After translation
the result is $(1-y,2x+y/2-1)$. The first corner shows the effect of
translation alone. Subtract that corner from the next two to get the
transformed side vectors $(0,2)$ and $(-1,1/2)$. Their determinant
is 2, so the parallelogram has twice the area of the original square.
<!-- /shared -->

## Run the example

The [matrix calculation](../src/signals/affineCoordinates2D.js) uses
offsets from the pivot when called without image dimensions. Its six
numbers describe the forward coordinate map. The table checks those
coordinates. Resampling a full image with the array operation also
requires OpenCV.js and an interpolation method.

```js
import { composeAffineMatrix2D } from '@nuthatch/math/signals/affineCoordinates2D.js'

const [a, b, tx, c, d, ty] = composeAffineMatrix2D({
  scaleX: 2, shearX: 0.5, rotation: Math.PI / 2, tx: 1, ty: -1
})
const corners = [[0, 0], [1, 0], [0, 1], [1, 1]]
console.table(corners.map(([x, y]) => ({
  x, y, 'New x': a * x + b * y + tx, 'New y': c * x + d * y + ty
})))
```

<!-- shared:definition -->
## Mathematical Definition

Coordinates increase rightward and upward. An input point $\mathbf{x}$ moves to

```math
\mathbf{x}'=\mathbf{c}+L(\mathbf{x}-\mathbf{c})+\mathbf{t},
\qquad L=R(\theta)\,\mathrm{Sh}\,S.
```

To locate the pivot $\mathbf{c}$, count columns from the left and rows
from the top, starting at zero. The transformation uses the pixel in column
$\lfloor N_x/2\rfloor$ and row $\lfloor N_y/2\rfloor$. Changing the
indexing labels leaves this pivot in place. When a dimension is even,
the geometric center falls between pixels on that axis.

```math
S=\begin{pmatrix}s_x&0\\0&s_y\end{pmatrix},\qquad
\mathrm{Sh}=\begin{pmatrix}1&k_x\\k_y&1\end{pmatrix},\qquad
R(\theta)=\begin{pmatrix}\cos\theta&-\sin\theta\\\sin\theta&\cos\theta\end{pmatrix}.
```

The forward map first scales the image, then shears it, rotates it and finally
moves it by the translation vector $\mathbf{t}$. Both shears use the
same starting coordinates. The vertical shear uses the X coordinate
before the horizontal shear moves the point. The determinant of the
combined linear transformation is

$$
\det L=s_xs_y(1-k_xk_y).
$$
<!-- /shared -->

<!-- shared:inverse -->
### Finding the input for each output value

For each output point $\mathbf{x}'$, the sampler reverses the translation
and applies the inverse linear transformation to find the input position.

```math
g(\mathbf{x}')=A\,f\!\left(\mathbf{c}+L^{-1}(\mathbf{x}'-\mathbf{c}-\mathbf{t})\right).
```

The equation for point movement and this inverse sampling equation describe the
same transformation. Using the forward matrix to sample would move the pattern
in the wrong direction.
<!-- /shared -->

<!-- shared:limits -->
### Can I undo a transformation by applying its inverse?

An inverse transformation can tell you where a point started. It
cannot recover a feature that moved out of the frame. Interpolation
can also change sample values even when the whole image stays in view.

For a continuous signal on the full plane,
$\int |g|^2=A^2|\det L|\int |f|^2$. With $A=1$, rotation and translation
preserve energy in that setting. On a finite grid, cropping
and interpolation can change the energy. The sampler applies the specified
amplitude without compensating for the change in area.
<!-- /shared -->

See the [Affine Transform implementation](../src/operations2d/unary/AffineTransform2DOp.js) and the [2D operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=affineTransform-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:affineTransform). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
