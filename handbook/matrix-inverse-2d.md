# Undoing a linear transformation

<!-- Generated from Chirplet article metadata -->

## Summary

The inverse of a nonsingular square matrix undoes the linear transformation represented by that matrix. Multiplying the matrix by its inverse gives the identity matrix.

$$
A A^{-1}= A^{-1} A=I
$$

---

<!-- End generated reference -->

An inverse matrix undoes a square linear transformation. Write the
original matrix as $A$ and a candidate inverse as $B$. The product $BA$
must equal the identity matrix, which leaves every coordinate vector
unchanged.

<!-- shared:matrices -->
```math
\begin{aligned}
 A&=\begin{bmatrix}2&1\\1&1\end{bmatrix},\\[6pt]
 A^{-1}&=\begin{bmatrix}1&-1\\-1&2\end{bmatrix}.
 \end{aligned}
```
<!-- /shared -->

<!-- shared:example -->
## Does the proposed inverse undo the mixing of both coordinates?

Use the original matrix $A$ with rows $(2,1)$ and $(1,1)$.
Let $B$ be the proposed inverse with rows $(1,-1)$ and $(-1,2)$.
To find entry $(r,c)$ of $BA$,
multiply row $r$ of $B$ by column $c$ of $A$ and add the two products.

| Row | Column | First | Second | Sum |
| --- | --- | --- | --- | --- |
| 0 | 0 | 2 | -1 | 1 |
| 0 | 1 | 1 | -1 | 0 |
| 1 | 0 | -2 | 2 | 0 |
| 1 | 1 | -1 | 2 | 1 |

The sums give a 1 on each diagonal entry and a 0 elsewhere.
For example, the second coordinate of the first recovered column is
$-2+2=0$. Both original coordinate vectors are recovered.
<!-- /shared -->

## Multiply the proposed inverse by the original matrix

```js
import { operate1D } from '@nuthatch/math/operate1d'

const columns = [[2, 1], [1, 1]]
const inverseRows = [[1, -1], [-1, 2]]
console.table(inverseRows.flatMap((row, r) => columns.map((column, c) => {
  const { real } = operate1D({
    operation: 'multiply', input: { real: row }, secondInput: { real: column }
  })
  return { Row: r, Column: c, First: real[0], Second: real[1], Sum: real[0] + real[1] }
})))
```

<!-- shared:grid -->
## Reading the grid

Rows start at the top and columns at the left, both numbered from zero.
Only the displayed order matters. A physical spacing or a change of labels
does not multiply the entries by a sample area.
<!-- /shared -->

## Check the result

The determinant of $A$ is $2\cdot1-1\cdot1=1$. Interchanging the
diagonal entries and negating the other entries gives $B$ after division
by this determinant. Equal columns would give zero determinant and no
inverse. The example verifies a proposed inverse by multiplication.

The general `matrix-inverse` operation in [`operate2D`](../src/operate2d.js)
requires an initialized [OpenCV.js module](../src/opencv.js).

See the [implementation](../src/operations2d/unary/MatrixAlgebra2D.js) and the
[operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=matrix-inverse-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:matrix-inverse). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
