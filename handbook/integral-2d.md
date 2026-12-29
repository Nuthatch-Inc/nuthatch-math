# Summed area tables

<!-- Generated from Chirplet article metadata -->

## Summary

The 2D integral produces a summed area table. Each entry gives the sum of the pixels in the rectangle from the lower left corner of the image to that position.

$$
F(x,y) = \sum_{x'=0}^{x} \sum_{y'=0}^{y} f(x',y')
$$

## Parameters

- **Normalize** ($\text{norm}$) — Divide each sum by the number of pixels in the full image.

## Properties

- **Prefix sums.** Each sum includes the lower-left pixel and the pixel you inspect.
- **Rows and columns.** Chirplet adds across each row, then up each column.
- **Complex images.** Chirplet adds real and imaginary values separately.
- **Normalize.** The upper-right entry becomes the mean of the whole image.

---

<!-- End generated reference -->

A summed area table stores rectangular sums. Four entries can give
the sum over an interior rectangle, regardless of the number of pixels
inside it.

<!-- shared:definition -->
## Comparison with 1D Integral

A 1D integral gives a running sum along one axis. A **summed area table**
extends the sum to both axes. Each entry includes all pixels from the
lower-left corner through the current column and row.

$$F(x,y) = \sum_{x'=0}^{x} \sum_{y'=0}^{y} f(x',y')$$

In these sums, $x$ counts steps to the right and $y$ counts steps up
from the lower-left pixel, starting at zero.
<!-- /shared -->

<!-- shared:recurrence -->
## Mathematical Definition

### Summed Area Table (Discrete)

Add the sums to the left and below the current pixel, then add the
pixel itself. The two rectangles overlap, so subtract the overlap once.

$$F(x,y) = f(x,y) + F(x-1,y) + F(x,y-1) - F(x-1,y-1)$$

Use $F(x,y) = 0$ for $x \lt 0$ or $y \lt 0$, outside the starting edges.

The operation first sums along each row. It then sums those results up each column.

### Normalized Form

Normalization divides each entry by the total pixel count
$N=N_x N_y$.

$$F_{\text{norm}}(x,y) = \frac{1}{N} \sum_{x'=0}^{x} \sum_{y'=0}^{y} f(x',y')$$

The upper-right entry now gives the mean of the whole image.
The operation treats each pixel as one unit of area. To approximate a
physical area integral on a uniform grid, use unnormalized sums and
multiply the sum by the area of one pixel, $`|\Delta x\,\Delta y|`$.
The absolute value keeps the area positive when an axis runs backward.
<!-- /shared -->

<!-- shared:example -->
## How do you add the two rightmost pixels in the top row?

Take a bottom row of $(1,2,3)$ and a top row of $(4,5,6)$.
Count rows upward from zero. First sum across each row, then add those
running totals up each column. The last column of the table gives the
resulting area sums.

| X | Y | Pixel | Across | Area |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 1 | 1 |
| 1 | 0 | 2 | 3 | 3 |
| 2 | 0 | 3 | 6 | 6 |
| 0 | 1 | 4 | 4 | 5 |
| 1 | 1 | 5 | 9 | 12 |
| 2 | 1 | 6 | 15 | 21 |

Start with all 21 units. Subtract the bottom row (6) and the left
column (5). Add back their shared corner (1) because it was removed
twice. This leaves $21-6-5+1=11$, which is $5+6$.
<!-- /shared -->

## Build the table with running sums

```js
import { operate1D } from '@nuthatch/math/operate1d'

const pixels = [[1, 2, 3], [4, 5, 6]] // Bottom row first
const sum = real => operate1D({ operation: 'integral', input: { real } }).real
const across = pixels.map(sum)
const columns = [0, 1, 2].map(x => sum(across.map(row => row[x])))
console.table(pixels.flatMap((row, y) => row.map((pixel, x) => ({
  X: x, Y: y, Pixel: pixel, Across: across[y][x], Area: columns[x][y]
}))))
```

## Check the result

The example applies [one-dimensional running sums](integral.md) in
both directions, starting with the bottom row. It checks the arithmetic
without a graphics context. The 2D `integral` operation requires WebGL
textures. Normalize only after both sums by dividing each entry by six.
The top-right value then becomes the image mean, 3.5.

See the [implementation](../src/operations2d/unary/Integral2DOp.js) and the
[operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=integral-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:integral). Equations last checked by GPT-6.3 Astra Max on 2026-12-27. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
