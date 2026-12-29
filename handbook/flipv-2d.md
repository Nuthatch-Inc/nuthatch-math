# Flip Vertical

<!-- Generated from Chirplet article metadata -->

## Summary

A vertical flip reverses the order of the rows in an image. Each pixel stays in its original column.

```math
\text{flipV}(f)(x,y) = f(x,\; N_y - 1 - y)
```

## Properties

- Self-inverse: applying twice returns the original
- Values are unchanged; only positions are rearranged
- Works on any signal dimensions

---

<!-- End generated reference -->

<!-- shared:example -->
## Which row stays fixed when you flip an odd-height image?

Take one column of five samples, numbered 1 through 5 from top
to bottom. Use zero-based row indices. The geometric midpoint lies
on row 2.

| Row | Before | After |
| --- | --- | --- |
| 0 | 1 | 5 |
| 1 | 2 | 4 |
| 2 | 3 | 3 |
| 3 | 4 | 2 |
| 4 | 5 | 1 |

Reflected row indices add to 4. Row 2 is its own partner, so its
value stays at 3. The top and bottom exchange places. In an image
with an even number of rows the midpoint falls between rows and no
row remains fixed. Every column follows this rule.
<!-- /shared -->

## Run the example

A one-column image has no horizontal displacement under a half turn.
The [array reversal](../src/operations2d/unary/Reverse2DOp.js) therefore
gives the vertical flip on this slice. The full vertical flip uses
a WebGL texture. This example checks its index mapping on one slice.

```js
import { operate2D } from '@nuthatch/math/operate2d'

const input = { rows: 5, cols: 1, real: [1, 2, 3, 4, 5] }
const output = operate2D({ operation: 'reverse', params: { about: 'midpoint' }, input })
console.table(input.real.map((Before, Row) => ({
  Row, Before, After: output.real[Row]
})))
```

<!-- shared:definition -->
## Mathematical Definition

A vertical flip reverses row order within each column.

```math
\text{flipV}(f)(x,y) = f(x,\; N_y - 1 - y)
```

where $N_y$ is the vertical dimension of the signal.

The formula uses zero-based pixel indices. Reflection is about the geometric
midpoint of the image, regardless of centered/corner display coordinates. Both
complex channels move together without conjugation. The dimensions, origin
setting and sum of squared magnitudes are preserved.

## Why two vertical flips restore the image

Number the rows from zero. The first flip takes position $y$ to
$N_y-1-y$. The second flip takes that position to
$N_y-1-(N_y-1-y)=y$. Every pixel returns to its original
position with its original value. Neither step requires interpolation
or any adjustable parameters.
<!-- /shared -->

See the [Flip Vertical implementation](../src/operations2d/unary/Flip2DOp.js) and the [2D operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=flipv-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:flipv). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
