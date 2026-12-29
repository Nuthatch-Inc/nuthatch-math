# Reducing a system of equations by rows

<!-- Generated from Chirplet article metadata -->

## Summary

Row reduction reveals the pivot columns of a matrix. For a system of equations, the reduced matrix shows which variables are free and whether a solution exists.

$$
\operatorname{rref}(A)
$$

## Parameters

- **Pivot cutoff** — Choose how small a pivot can be before the calculation skips it.

---

<!-- End generated reference -->

Row operations preserve the solutions of a linear system. You can
swap two rows, multiply a row by a nonzero number or add a multiple
of another row. Apply each change to the entire row, including the
right-hand side.

<!-- shared:system -->
## Solve two equations

Consider $x+y=3$ and $2x-y=0$. Put the coefficients of $x$ and $y$
in the first two columns and the right-hand side in the last column.
This is an **augmented matrix**.
<!-- /shared -->

<!-- shared:example -->
## Which row operations isolate the two unknowns?

Start with the augmented rows $(1,1,3)$ and $(2,-1,0)$. Subtract
twice the first row from the second to obtain $(0,-3,-6)$. Divide that
row by $-3$, then subtract it from the first row. The middle columns
give the coefficients of $x$ and $y$.

| Row | X | Y | Right |
| --- | --- | --- | --- |
| 0 | 1 | 0 | 1 |
| 1 | 0 | 1 | 2 |

The rows now say $x=1$ and $y=2$. In the original equations,
$1+2=3$ and $2(1)-2=0$, so both measurements agree.
<!-- /shared -->

## Carry out the row operations

```js
import { operate1D } from '@nuthatch/math/operate1d'

const first = { real: [1, 1, 3] }
const second = { real: [2, -1, 0] }
const scale = (input, factor) => operate1D({
  operation: 'scale', input, params: { scaleReal: factor }
})
const subtract = (input, secondInput) => operate1D({
  operation: 'subtract', input, secondInput
})
const y = scale(subtract(second, scale(first, 2)), -1 / 3)
const x = subtract(first, y)
console.table([x, y].map(({ real }, row) => ({
  Row: row, X: real[0], Y: real[1], Right: real[2]
})))
```

<!-- shared:pivots -->
In **reduced row echelon form** (RREF), the first nonzero entry of
each nonzero row is a 1 called a **pivot**. It is the only nonzero
entry in its column. Pivots move to the right as you go down the rows.
All zero rows come last. A pivot in the right-hand side means a
contradiction. Otherwise, a coefficient column without a pivot
corresponds to a free variable.
<!-- /shared -->

<!-- shared:tolerance -->
The operation uses row swaps and elimination on real or complex tables
with up to 128 rows and 128 columns, including the right-hand side.
For each column, it compares the largest remaining real or imaginary
component in absolute value with the original peak in that column
times $`\max(m,n)\,\varepsilon`$. Here $m$ and $n$ count rows and
columns. **Sample precision** uses $2^{-23}$ for $\varepsilon$ and
**Double precision** uses $2^{-52}$. A pivot must exceed that cutoff.
For nearly dependent columns, the pivot count can differ from
[Rank](matrix-properties-2d.md), which uses singular values.
<!-- /shared -->

## Check the result

The two leading columns form the identity. The example chooses
pivots by hand and carries out three elementary row operations.
Near a zero pivot, the numerical cutoff can change the number of
variables that the algorithm treats as free.

The general `row-reduction` operation in [`operate2D`](../src/operate2d.js)
requires an initialized [OpenCV.js module](../src/opencv.js).

See the [implementation](../src/operations2d/unary/MatrixAlgebra2D.js) and the
[operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=row-reduction-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:row-reduction). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
