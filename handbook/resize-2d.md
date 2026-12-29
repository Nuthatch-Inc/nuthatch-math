# Resize

<!-- Generated from Chirplet article metadata -->

## Summary

Resize enlarges or shrinks the contents of a 2D signal while keeping the dimensions of the image grid fixed.

```math
S_{k_x,k_y}(f)=\operatorname{center}_{N_x,N_y}\!\left(\operatorname{resize}_{M_x,M_y}f\right)
```

## Parameters

- **Scale X** ($k_x$) — Positive horizontal scale factor. The editor range is 0.1–10. Values above 1 enlarge; values below 1 shrink.
- **Scale Y** ($k_y$) — Positive vertical scale factor. The editor range is 0.1–10. Scaling is independent along the two axes.
- **Interpolation** — Nearest Neighbor, Bilinear or Bicubic. The selected method is applied separately to both complex channels.

## Properties

- Output dimensions remain unchanged
- Resized contents are centered, cropped or surrounded by zeros
- Intermediate dimensions are rounded to whole samples, with a minimum of one per axis
- Bicubic interpolation can overshoot the input range

---

<!-- End generated reference -->

<!-- shared:example -->
## How much room does a resized image occupy on its original canvas?

Start with six columns and four rows. Leave the height unchanged
and vary the horizontal scale. The intermediate width is the rounded
number of columns. The offset locates the left edge of the resized
image in the original canvas, counting columns from zero.

| Scale | Width | Offset | Visible |
| --- | --- | --- | --- |
| 0.500000 | 3 | 2 | 3 |
| 0.750000 | 5 | 1 | 5 |
| 1 | 6 | 0 | 6 |
| 1.500000 | 9 | -1 | 6 |

The original central sample is in column 3. At scale 0.5 the
intermediate width is 3, with center in column 1. The left edge must
therefore move to column $3-1=2$. At scale 0.75 the width rounds
from 4.5 to 5. At scale 1.5 the width is 9 and the offset is negative,
so the first column lies outside the canvas. The output still has
six columns in every case.
<!-- /shared -->

## Run the example

The [dimension calculation](../src/operations2d/resizeAllocation.js) and
placement helper run without a graphics device. The last column counts
the overlap with the canvas. This checks sizes and positioning only.
The full array operation uses OpenCV.js to interpolate pixel values.

```js
import { getResizeAllocation } from '@nuthatch/math/operations2d/resizeAllocation.js'
import { getGpuOrderResizePlacement } from '@nuthatch/math/operations2d/unary/Resize2DOp.js'

console.table([0.5, 0.75, 1, 1.5].map(Scale => {
  const { newCols: Width, newRows } = getResizeAllocation(6, 4, Scale, 1)
  const { offsetX: Offset } = getGpuOrderResizePlacement(6, 4, Width, newRows)
  const Visible = Math.min(6, Offset + Width) - Math.max(0, Offset)
  return { Scale, Width, Offset, Visible }
}))
```

<!-- shared:definition -->
## Sampled dimensions and centering

For an input with $N_x$ columns and $N_y$ rows, the intermediate dimensions are

$$
M_x=\max(1,\operatorname{round}(N_x k_x)),\qquad
M_y=\max(1,\operatorname{round}(N_y k_y)).
$$

The effective size ratios are therefore $M_x/N_x$ and $M_y/N_y$. Two nearby
scale values can produce the same dimensions and the same output. Positive
half-integer dimensions round upward.

The intermediate image is placed so its central screen sample, at column
$\lfloor M_x/2\rfloor$ and row $\lfloor M_y/2\rfloor$ counted from the top,
lands on the corresponding central sample of the original canvas. Content
outside that canvas is cropped. Uncovered locations are zero. This placement
stays the same when coordinate labels switch between centered and corner indexing.
For even dimensions, the selected central sample differs from the geometric
midpoint between pixels.

Integer size rounding, interpolation and centering can produce different
results from evaluating a continuous function at $f(x/k_x,y/k_y)$ or
scaling coordinates in an affine transformation.

## Interpolation

The array operation uses OpenCV’s resize implementation. In each axis, a resized
sample with index $u$ uses source position

$$
\left(u+\tfrac12\right)\frac{N}{M}-\tfrac12
$$

for linear and cubic interpolation. These indices describe OpenCV's array
order, before the centered placement. At resize boundaries, source-edge samples
are replicated. The zeros outside the smaller placed image are a separate step.

- **Nearest Neighbor** uses the source index $\lfloor uN/M\rfloor$. It preserves
  sampled values but can look blocky and lose narrow features when shrinking.
- **Bilinear** interpolates from adjacent samples along each axis. It smooths
  transitions but does not guarantee alias-free downsampling.
- **Bicubic** uses four neighboring samples per axis with OpenCV's cubic kernel.
  It can retain sharper transitions, but may overshoot or undershoot the input
  range, including producing negative values from nonnegative input.

The real and imaginary channels use the same geometry and interpolation. With
both scale factors equal to 1, the output is an unchanged copy. General resizing
does not preserve the sum, energy or Fourier spectrum, and shrinking followed
by enlargement does not restore discarded detail.

See OpenCV's [geometric transformations and resize reference](https://docs.opencv.org/4.x/da/d54/group__imgproc__transform.html)
for the interpolation methods. The operation adds the fixed-canvas centering,
cropping and padding described above.
<!-- /shared -->

See the [Resize implementation](../src/operations2d/unary/Resize2DOp.js) and the [2D operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=resize-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:resize). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
