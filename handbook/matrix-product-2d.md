# Multiplying a matrix by a column

<!-- Generated from Chirplet article metadata -->

## Summary

Matrix multiplication combines rows of the first matrix with columns of the second. Each output entry is the sum of the products of corresponding entries in one row and one column.

$$
(AB)_{rc}=\sum_{k=0}^{n-1} A_{rk} B_{kc}
$$

---

<!-- End generated reference -->

A matrix product sums the products of corresponding entries in a
row of the first matrix and a column of the second. The same column
of weights can measure a change across each row of an image.

<!-- shared:example -->
## How much does each row change from left to right?

Use weights $-1,0,1$ on a row of three samples. Multiply by each
weight, then add the three contributions. The column labeled Change
holds the result.

```math
\begin{bmatrix}1&2&3\\9&7&4\end{bmatrix}
\begin{bmatrix}-1\\0\\1\end{bmatrix}
=\begin{bmatrix}2\\-5\end{bmatrix}
```

| Row | Left | Middle | Right | Change |
| --- | --- | --- | --- | --- |
| 0 | -1 | 0 | 3 | 2 |
| 1 | -9 | 0 | 4 | -5 |

Reading across the lower row gives $9(-1)+7(0)+4(1)=-5$.
The middle entry has no effect because its weight is zero.
<!-- /shared -->

## Calculate the weighted row sums

```js
import { operate1D } from '@nuthatch/math/operate1d'

const rows = [[1, 2, 3], [9, 7, 4]]
const weights = { real: [-1, 0, 1] }
console.table(rows.map((row, index) => {
  const { real } = operate1D({
    operation: 'multiply', input: { real: row }, secondInput: weights
  })
  return {
    Row: index, Left: real[0], Middle: real[1], Right: real[2],
    Change: real[0] + real[1] + real[2]
  }
}))
```

<!-- shared:shape -->
## Which shapes fit?

An $m$ by $n$ matrix times an $n$ by $p$ matrix gives $m$ rows and $p$
columns. The two inner counts must match. Reversing the order above
would pair one column with two rows, so the reverse product is undefined.
<!-- /shared -->

## Check the result

Direct subtraction gives $3-1=2$ and $4-9=-5$. Changing either
middle entry leaves both answers intact. The example combines
[pointwise products](multiply.md) and sums for a single column.
The general `matrix-product` operation accepts dimensions from 1 to 128.
It uses WebGL textures and OpenCV.js. With complex entries the product
uses the given coefficients. Conjugate explicitly when needed.

See the [implementation](../src/operations2d/binary/MatrixProduct2DOp.js) and the
[operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=matrix-product-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:binary:matrix-product). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
