# Transposing a complex matrix

<!-- Generated from Chirplet article metadata -->

## Summary

The matrix transpose exchanges rows and columns. The adjoint also takes the complex conjugate of each entry.

$$
(A^{\mathsf{T}})_{rc}=A_{cr}
$$

## Parameters

- **Mode** — Plain preserves each entry. Conjugate (adjoint) changes the sign of each imaginary part.

---

<!-- End generated reference -->

The transpose exchanges row and column numbers. Its entry in row
$r$, column $c$ is $A_{cr}$. The adjoint also conjugates the value
that moves to each new position.

<!-- shared:example -->
## Which entries change sign when you form the adjoint?

Use rows $(1,2+\mathrm{i},3)$ and $(4-2\mathrm{i},5,6)$. Count
rows downward and columns to the right from zero. The adjoint has
three rows of two entries. The last two columns compare the imaginary parts
of the transpose and the adjoint. The real part is common
to both.

| Row | Column | Real | Transpose imag. | Adjoint imag. |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 0 | 0 |
| 0 | 1 | 4 | -2 | 2 |
| 1 | 0 | 2 | 1 | -1 |
| 1 | 1 | 5 | 0 | 0 |
| 2 | 0 | 3 | 0 | 0 |
| 2 | 1 | 6 | 0 | 0 |

The original $(0,1)$ entry moves to $(1,0)$. Its imaginary part
changes from 1 to $-1$ in the adjoint. The other nonzero imaginary
part changes from $-2$ to 2.

```math
A^{\mathsf{H}}=
\begin{bmatrix}
1 & 4+2\mathrm{i} \\ 2-\mathrm{i} & 5 \\ 3 & 6
\end{bmatrix}
```
<!-- /shared -->

## Read the transposed entries

```js
import { operate2D, operationShape2D } from '@nuthatch/math/operate2d'

const input = {
  rows: 2, cols: 3, real: [1, 2, 3, 4, 5, 6], imag: [0, 1, 0, -2, 0, 0]
}
const { rows, cols } = operationShape2D({ operation: 'matrix-transpose', input })
const conjugate = operate2D({ operation: 'conjugate', input })
console.table(Array.from({ length: rows * cols }, (_, k) => {
  const row = Math.floor(k / cols)
  const column = k % cols
  const source = column * input.cols + row
  return {
    Row: row, Column: column, Real: input.real[source],
    'Transpose imag.': input.imag[source], 'Adjoint imag.': conjugate.imag[source]
  }
}))
```

<!-- shared:adjoint -->
## Why conjugate?

Take a column $z$ with entries $1$ and $\mathrm{i}$. Multiplying its
plain transpose by $z$ gives $1+\mathrm{i}^2=0$, even though the column
has two nonzero entries. The adjoint gives the squared length.

$$
z^{\mathsf{H}}z=1+(-\mathrm{i})\mathrm{i}=2
$$

In general, the adjoint (also called the Hermitian transpose) satisfies

$$
(A^{\mathsf{H}})_{rc}=\overline{A_{cr}}.
$$

The two modes agree for real entries. Applying the same mode twice
restores the original matrix.
<!-- /shared -->

## Check the result

Take the adjoint again. The two index swaps and two sign changes undo
each other. This example uses the output shape and array conjugation,
then reads the entries in transposed order. The full `matrix-transpose`
operation runs on WebGL textures.

See the [implementation](../src/operations2d/unary/MatrixTranspose2DOp.js) and the
[operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=matrix-transpose-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:matrix-transpose). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
