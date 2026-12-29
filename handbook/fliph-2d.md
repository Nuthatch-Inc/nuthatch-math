# Flip Horizontal

<!-- Generated from Chirplet article metadata -->

## Summary

A horizontal flip reverses the order of the columns in an image. Each pixel stays in its original row.

```math
\text{flipH}(f)(x,y) = f(N_x - 1 - x,\; y)
```

## Properties

- Self-inverse: applying twice returns the original
- Values are unchanged; only positions are rearranged
- Works on any signal dimensions

---

<!-- End generated reference -->

<!-- shared:example -->
## Which columns trade places in an even-width image?

Label a row of four samples with the values 1 through 4 from left
to right. Use zero-based column indices. The midpoint lies between
columns 1 and 2.

| Column | Before | After |
| --- | --- | --- |
| 0 | 1 | 4 |
| 1 | 2 | 3 |
| 2 | 3 | 2 |
| 3 | 4 | 1 |

An input column and its reflected column add to 3. Thus the
middle pair exchange places. In centered coordinates these columns
have $x=-1$ and $x=0$. The mirror line lies at $x=-1/2$, so the
origin moves one column left. Every row follows this rule.
<!-- /shared -->

## Run the example

A one-row image has no vertical displacement under a half turn.
The [array reversal](../src/operations2d/unary/Reverse2DOp.js) therefore
gives the horizontal flip on this slice. The full horizontal flip uses
a WebGL texture. This example checks its index mapping on one slice.

```js
import { operate2D } from '@nuthatch/math/operate2d'

const input = { rows: 1, cols: 4, real: [1, 2, 3, 4] }
const output = operate2D({ operation: 'reverse', params: { about: 'midpoint' }, input })
console.table(input.real.map((Before, Column) => ({
  Column, Before, After: output.real[Column]
})))
```

<!-- shared:definition -->
## Mathematical Definition

A horizontal flip reverses column order within each row.

```math
\text{flipH}(f)(x,y) = f(N_x - 1 - x,\; y)
```

where $N_x$ is the horizontal dimension of the signal.

The formula uses zero-based pixel indices. Reflection is about the geometric
midpoint of the image, regardless of centered/corner display coordinates. Both
complex channels move together without conjugation. The dimensions, origin
setting and sum of squared magnitudes are preserved.

## Why two horizontal flips restore the image

Number the columns from zero. The first flip takes position $x$ to
$N_x-1-x$. The second flip takes that position to
$N_x-1-(N_x-1-x)=x$. Every pixel returns to its original
position with its original value. Neither step requires interpolation
or any adjustable parameters.
<!-- /shared -->

See the [Flip Horizontal implementation](../src/operations2d/unary/Flip2DOp.js) and the [2D operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=fliph-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:fliph). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
