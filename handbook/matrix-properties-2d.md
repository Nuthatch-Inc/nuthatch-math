# Determinant, trace and rank

<!-- Generated from Chirplet article metadata -->

## Summary

Matrix Properties reports one number that describes a matrix. For a real square matrix, the determinant gives the signed scale factor for area or volume. The trace is the sum of the diagonal entries, and the rank counts independent columns.

$$
\det A=\prod_k \lambda_k
$$

## Parameters

- **Measure** — Choose Determinant or Trace for a square matrix. Rank also accepts rectangular matrices.
- **Rank cutoff** — In Rank, choose how small a direction can be before you count it as lost.

---

<!-- End generated reference -->

The columns of a real two-by-two matrix describe the images of the
two coordinate vectors. The determinant is the signed area of the
parallelogram that they span. Its sign records the orientation. The
trace is the sum of the diagonal entries. Rank counts independent
directions in the output.

<!-- shared:example -->
## Which measurements change when you swap the columns?

Take the rows $(3,2)$ and $(1,2)$, then exchange the two columns.
For rows $(a,b)$ and $(c,d)$, the determinant is $ad-bc$ and the
trace is $a+d$. The first column of the table counts swaps. The next two columns show
$ad$ and $bc$.

| Swaps | Diagonal product | Off-diagonal product | Determinant | Trace |
| --- | --- | --- | --- | --- |
| 0 | 6 | 2 | 4 | 5 |
| 1 | 2 | 6 | -4 | 3 |

The products trade places, reversing the sign of their difference.
The area remains 4. Both determinants are nonzero, so both matrices
have rank 2. The new diagonal entries are 2 and 1.
<!-- /shared -->

## Check the two-by-two formulas

```js
import { operate1D } from '@nuthatch/math/operate1d'

const matrices = [[3, 2, 1, 2], [2, 3, 2, 1]]
console.table(matrices.map(([a, b, c, d], swaps) => {
  const { real } = operate1D({
    operation: 'multiply', input: { real: [a, b] }, secondInput: { real: [d, c] }
  })
  return {
    Swaps: swaps, 'Diagonal product': real[0], 'Off-diagonal product': real[1],
    Determinant: real[0] - real[1], Trace: a + d
  }
}))
```

<!-- shared:eigenvalues -->
## Check the eigenvalues

For a square matrix the eigenvalues, counted with their multiplicities,
give two checks.

$$
\det A=\prod_k\lambda_k,\qquad
\operatorname{tr} A=\sum_k\lambda_k=\sum_k A_{kk}.
$$

The original matrix with rows $(3,2)$ and $(1,2)$ has eigenvalues
4 and 1. Their product and sum agree with its determinant and trace. For a complex table, either reading may be
complex. A rotation through a quarter turn in the plane gives another
test. Its eigenvalues $\mathrm{i}$ and $-\mathrm{i}$ have product 1 and sum 0.
<!-- /shared -->

<!-- shared:rank -->
A tiny determinant by itself says little about independence. Scaling
every entry of an invertible two-row matrix by $0.001$ scales its
determinant by $0.000001$ and leaves its rank unchanged.

For a table of $m$ rows and $n$ columns, **Rank** counts singular
values greater than

```math
\tau=\max(m,n)\,\varepsilon\,\sigma_{\max}.
```

Here $\sigma_{\max}$ is the largest singular value. **Sample precision**
uses $\varepsilon=2^{-23}$ and **Double precision** uses $2^{-52}$,
as in [Pseudoinverse](pseudoinverse-2d.md). For example, on a diagonal
matrix with entries 1 and $10^{-8}$ the two choices give ranks 1 and 2.
<!-- /shared -->

## Check the result

For the swapped matrix the characteristic polynomial is
$\lambda^2-3\lambda-4=(\lambda-4)(\lambda+1)$. Its roots add to 3 and
multiply to $-4$. The two-product calculation is specific to two rows
and two columns. It does not estimate numerical rank.

The general `matrix-properties` operation in [`operate2D`](../src/operate2d.js)
requires an initialized [OpenCV.js module](../src/opencv.js).

See the [implementation](../src/operations2d/unary/MatrixAlgebra2D.js) and the
[operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=matrix-properties-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:matrix-properties). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
