# Transpose

<!-- Generated from Chirplet article metadata -->

## Summary

Transpose exchanges the horizontal and vertical coordinates of every pixel, measured from the lower left corner. The width and height of the image exchange places.

```math
f^T(x,y) = f(y,\; x)
```

## Properties

- Self-inverse: applying twice returns the original
- Rectangular signals swap width and height
- Values are unchanged; only positions are rearranged

---

<!-- End generated reference -->

<!-- shared:example -->
## Why does the bottom-left corner stay fixed after transposing an image?

Take an image four columns wide and two rows high. Label its top
row 1 through 4 and its bottom row 5 through 8. Follow the four
corners. Both the input and output row indices in this table count
**down** from the top, starting at zero.

| Sample | Row | Column | New row | New column |
| --- | --- | --- | --- | --- |
| 1 | 0 | 0 | 3 | 1 |
| 4 | 0 | 3 | 0 | 1 |
| 5 | 1 | 0 | 3 | 0 |
| 8 | 1 | 3 | 0 | 0 |

To exchange Cartesian coordinates, first measure height from the
bottom. Input sample 5 has Cartesian coordinates $(0,0)$, so it stays
at the bottom left. Its new row index is 3 because the output is
four rows high. The top-left sample 1 starts at $(0,1)$ and moves
to $(1,0)$, the bottom right.
<!-- /shared -->

## Run the example

The [shape calculation](../src/operate2d.js) gives the output dimensions.
The example exchanges the Cartesian indices explicitly to provide
a reference for the WebGL texture operation. Ordinary matrix
transposition counts both row indices from the top and fixes the
top-left corner instead.

```js
import { operationShape2D } from '@nuthatch/math/operate2d'

const input = { rows: 2, cols: 4, real: [1, 2, 3, 4, 5, 6, 7, 8] }
const output = operationShape2D({ operation: 'transpose', input })
const corners = [[0, 0], [0, 3], [1, 0], [1, 3]]
console.table(corners.map(([Row, Column]) => ({
  Sample: input.real[Row * input.cols + Column], Row, Column,
  'New row': output.rows - 1 - Column,
  'New column': input.rows - 1 - Row
})))
```

<!-- shared:definition -->
## Mathematical Definition

Transpose exchanges the two Cartesian indices of each sample.

```math
f^T(x,y) = f(y,\; x)
```

For this formula, start at zero in the **bottom-left** corner. Here $x$ increases
rightward and $y$ upward.
The operation reflects the Cartesian sample grid across $y=x$ and exchanges
the width and height.

For example, read the following input and output from the top of the image.
The 4 in the bottom-left corner stays there.

```math
\begin{bmatrix}1&2&3\\4&5&6\end{bmatrix}
\longrightarrow
\begin{bmatrix}6&3\\5&2\\4&1\end{bmatrix}
```
<!-- /shared -->

<!-- shared:properties -->
## What changes when rows and columns exchange places

- $(f^T)^T = f$. Applying the operation twice restores the original signal.
- An $N_x$ by $N_y$ input becomes $N_y$ by $N_x$.
- This operation has no adjustable parameters.
- **Complex samples** move together with their signs unchanged.
- The sum of squared complex magnitudes is unchanged.
- $(f+g)^T$ transposes the complete input.
- Each input pixel maps to exactly one output pixel without interpolation.
- A 90° clockwise rotation is equivalent to a transpose followed by a vertical flip in these upward-increasing row coordinates, so $`\text{rot}_{90}^{\text{CW}}(f) = \text{flipV}(f^T)`$.
<!-- /shared -->

See the [Transpose implementation](../src/operations2d/unary/Transpose2DOp.js) and the [2D operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=transpose-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:transpose). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
