# Eigenvalues and eigenvectors of a matrix

<!-- Generated from Chirplet article metadata -->

## Summary

An eigenvector of a square matrix is a nonzero vector that the matrix maps to a scalar multiple of itself. The scalar is its eigenvalue. Together, the vector and eigenvalue form an eigenpair.

$$
A V = V D
$$

## Parameters

- **Output** — Choose Eigenvalues for the diagonal matrix D or Eigenvectors for the matching columns of V.

---

<!-- End generated reference -->

A nonzero vector $v$ is an eigenvector of a square matrix $A$ if
$Av=\lambda v$. The scalar $\lambda$ is its eigenvalue. Begin with a real
symmetric matrix whose eigenvectors are easy to check by hand.

<!-- shared:directions -->
```math
A=\begin{bmatrix}3&1\\1&3\end{bmatrix}.
```

Try two inputs by hand. Equal entries reinforce each other. Opposite
entries partly cancel.

```math
\begin{aligned}
 A\begin{bmatrix}1\\1\end{bmatrix}&=4\begin{bmatrix}1\\1\end{bmatrix},\\[6pt]
 A\begin{bmatrix}1\\-1\end{bmatrix}&=2\begin{bmatrix}1\\-1\end{bmatrix}.
 \end{aligned}
```
<!-- /shared -->

<!-- shared:example -->
## Why does a quarter turn give imaginary eigenvalues?

Take the matrix with rows $(0,-2)$ and $(2,0)$. It doubles the
length of each real vector and turns it a quarter turn counterclockwise.
Applying the matrix twice reverses the direction and multiplies the length
by four. Since $A^2=-4I$, each eigenvalue must satisfy $\lambda^2=-4$.

| Index | Real | Imaginary |
| --- | --- | --- |
| 0 | 0 | 2 |
| 1 | 0 | -2 |

```math
\begin{bmatrix}0&-2\\2&0\end{bmatrix}
 \begin{bmatrix}1\\-\mathrm{i}\end{bmatrix}
 = 2\mathrm{i}\begin{bmatrix}1\\-\mathrm{i}\end{bmatrix}.
```

The first vector has complex components even though all four matrix
entries are real. Conjugating the equation gives the second eigenvector
and its eigenvalue, $-2\mathrm{i}$.
<!-- /shared -->

## Compute the diagonal for the rotation

```js
import { complexEigensystem } from '@nuthatch/math/operations2d/util/complexEigensystem.js'

const scale = 2
const matrix = { real: Float64Array.of(0, -1, 1, 0), imag: new Float64Array(4) }
const diagonal = complexEigensystem(matrix, 2, false)
console.table([0, 1].map(index => ({
  Index: index, Real: scale * diagonal.real[3 * index],
  Imaginary: scale * diagonal.imag[3 * index]
})))
```

## Check the result

The eigenvalues add to the trace, 0, and multiply to the determinant,
4. The [general solver](../src/operations2d/util/complexEigensystem.js)
consumes scaled, row-major input arrays. The code divides the matrix
by 2 before solving and restores that factor to both eigenvalues.
Passing `false` requests the diagonal, whose two positions are 0 and 3.
Use fresh arrays because the solver modifies them.

The example calls the general solver directly. It supports up to 32
rows. The full `eigenpairs` array operation requires OpenCV.js and uses
a separate solver for real symmetric matrices of up to 128 rows.

See the [implementation](../src/operations2d/unary/MatrixAlgebra2D.js) and the
[operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=eigenpairs-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:eigenpairs). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
