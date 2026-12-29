# Fitting inconsistent measurements with a pseudoinverse

<!-- Generated from Chirplet article metadata -->

## Summary

The pseudoinverse of a matrix provides a least-squares solution to a linear system. It can fit inconsistent measurements or select a solution when several inputs produce the same output.

$$
B=A_{\tau}^{+},\qquad A B A=A_{\tau}
$$

## Parameters

- **Rank cutoff** — Sample precision ignores directions near the rounding noise in a saved signal. Double precision retains much smaller singular values.

---

<!-- End generated reference -->

A measurement matrix $A$ predicts a vector of readings from a
set of unknowns. Its pseudoinverse $A^+$ maps readings
back to a least-squares estimate. It minimizes the sum of the squared
magnitudes of the residuals. For a model that measures $x$, $y$ and
$x+y$, the pseudoinverse has two rows, one for each unknown.

<!-- shared:matrix -->
```math
A^{+}=\frac{1}{3}
\begin{bmatrix}2&-1&1\\-1&2&1\end{bmatrix}.
```
<!-- /shared -->

<!-- shared:example -->
## How can you share a discrepancy among three measurements?

Suppose the measurements of $x$, $y$ and $x+y$ are 1, 2 and 6.
The rows of $A$ are $(1,0)$, $(0,1)$ and $(1,1)$. Multiplying the first
row of $A^+$ by the reading column gives $(2-2+6)/3=2$. The second
gives $(-1+4+6)/3=3$. For each reading subtract the measured value from
the prediction.

| Row | Measured | Predicted | Residual |
| --- | --- | --- | --- |
| 0 | 1 | 2 | 1 |
| 1 | 2 | 3 | 1 |
| 2 | 6 | 5 | -1 |

Both columns of $A$ are perpendicular to the residual. For the first,
$1+0-1=0$. For the second, $0+1-1=0$. Changing either unknown adds
a nonzero prediction change perpendicular to the residual and therefore
increases the sum of squared errors.
<!-- /shared -->

## Apply the pseudoinverse to three readings

```js
import { operate1D } from '@nuthatch/math/operate1d'

const measured = [1, 2, 6]
const estimate = weights => operate1D({
  operation: 'multiply', input: { real: weights }, secondInput: { real: measured }
}).real.reduce((sum, term) => sum + term, 0) / 3
const x = estimate([2, -1, 1])
const y = estimate([-1, 2, 1])
const predicted = [x, y, x + y]
console.table(measured.map((value, row) => ({
  Row: row, Measured: value, Predicted: predicted[row], Residual: predicted[row] - value
})))
```

<!-- shared:definition -->
For an $m$ by $n$ matrix, the Moore–Penrose inverse has $n$ rows and
$m$ columns. Both dimensions can range from 1 to 128. Apply it to a
column of measurements to find the least-squares fit using the retained
directions. Among equally good fits, it selects the input of smallest
Euclidean length. For a square invertible matrix, this agrees with
[Matrix Inverse](matrix-inverse-2d.md) when all singular values clear the
chosen cutoff.

To check the Moore–Penrose inverse $B$, verify $ABA=A$ and $BAB=B$.
Both $AB$ and $BA$ must equal their own conjugate transposes. If the
cutoff discards a nonzero direction, use the matrix with that direction
removed in these identities. For example, the column
$(1,\mathrm{i})^{\mathsf T}$ has pseudoinverse $(1,-\mathrm{i})/2$.
The sign changes because the inner product conjugates one factor.
<!-- /shared -->

<!-- shared:cutoff -->
The operation inverts singular values above $\tau$ and sets the reciprocal
of every smaller or equal value to zero. The result is the pseudoinverse
of the matrix with those directions removed.

```math
\tau=\max(m,n)\,\epsilon\,\sigma_{\max}.
```

Here $\sigma_{\max}$ is the largest singular value. **Sample precision**
uses $\epsilon=2^{-23}$. **Double precision** uses $\epsilon=2^{-52}$.
Changing the cutoff does not restore digits lost when the input was saved.
<!-- /shared -->

## Check the result

The normal equations for this full-column-rank example are
$2x+y=7$ and $x+2y=8$. Solving them gives $(2,3)$ independently.
The code applies the displayed pseudoinverse to real measurements.

The general `pseudoinverse` operation in [`operate2D`](../src/operate2d.js)
requires an initialized [OpenCV.js module](../src/opencv.js).

See the [implementation](../src/operations2d/unary/MatrixAlgebra2D.js) and the
[operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=pseudoinverse-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:pseudoinverse). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
