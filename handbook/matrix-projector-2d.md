# Projecting onto the null space of a matrix

<!-- Generated from Chirplet article metadata -->

## Summary

A matrix projector can separate the part of an input that affects the measurements from the part that leaves them unchanged. It can also project measurements onto the set of possible outputs.

$$
P^2=P,\quad P^{\mathsf H}=P
$$

## Parameters

- **Project onto** — Choose Null space or Row space for inputs. Choose Column space or Left null space for outputs.
- **Rank cutoff** — Use the same singular value cutoff as Rank and Pseudoinverse.

---

<!-- End generated reference -->

Suppose two meters report $x+y$ and $y+z$. Their readings cannot
distinguish between inputs that differ by a multiple of
$v=(1,-1,1)^{\mathsf T}$. These invisible changes form the null space
of the measurement matrix.

<!-- shared:projector -->
The input matrix $A$ has rows $(1,1,0)$ and $(0,1,1)$. Its null space
consists of the changes that leave both readings alone. The projector
acts on three settings, so it has three rows and three columns.

```math
P=\frac13\begin{bmatrix}
 1&-1&1\\ -1&1&-1\\ 1&-1&1
 \end{bmatrix}.
```

Read down the first column. Increasing the outside settings by $1/3$
and decreasing the middle one by $1/3$ keeps both sums at zero.
Each column is a multiple of the same direction. The nullity is one.
<!-- /shared -->

<!-- shared:example -->
## Which part of a change leaves both meters untouched?

Take the input $u=(3,0,0)^{\mathsf T}$. The null direction is
$v=(1,-1,1)^{\mathsf T}$. Its squared length is 3. The projection of
$u$ onto that direction is $v(v^{\mathsf T}u)/3$. Subtract this part
from $u$ to find the component in the row space.

| Index | Input | Null space | Row space |
| --- | --- | --- | --- |
| 0 | 3 | 1 | 2 |
| 1 | 0 | -1 | 1 |
| 2 | 0 | 1 | -1 |

The null component gives readings $1-1=0$ and $-1+1=0$. The
remaining component gives $2+1=3$ and $1-1=0$, exactly the original
readings. The components are perpendicular because their dot product
is $2-1-1=0$.
<!-- /shared -->

## Split the input along a known null direction

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [3, 0, 0] }
const direction = { real: [1, -1, 1] }
const dot = vector => operate1D({
  operation: 'multiply', input: direction, secondInput: vector
}).real.reduce((sum, value) => sum + value, 0)
const factor = dot(input) / dot(direction)
console.table(input.real.map((value, k) => {
  const hidden = factor * direction.real[k]
  return { Index: k, Input: value, 'Null space': hidden, 'Row space': value - hidden }
}))
```

<!-- shared:spaces -->
## Choose the space

For an $m$ by $n$ matrix, $A^+$ is the [pseudoinverse](pseudoinverse-2d.md).
The superscript $\mathsf H$ means conjugate transpose.

| Project onto | Matrix | Size | What remains |
| --- | --- | --- | --- |
| Null space | $I-A^+A$ | $n\times n$ | Input directions that map to zero |
| Row space | $A^+A$ | $n\times n$ | Input directions spanned by columns of $A^{\mathsf H}$ |
| Column space | $AA^+$ | $m\times m$ | Outputs that the matrix can produce |
| Left null space | $I-AA^+$ | $m\times m$ | Measurement errors perpendicular to all possible outputs |

Both meter readings in the example can vary independently. **Column
space** gives the two-by-two identity and **Left null space** gives zeros.
Each projector is Hermitian. Applying it twice gives the same result
as applying it once.
<!-- /shared -->

## Check the result

The columns of $P=vv^{\mathsf T}/3$ are multiples of $v$ and
$Pv=v$, so $P^2=P$. The example uses one known real null direction.
For a complex direction the projection uses the conjugate transpose.
A numerical rank cutoff can discard a weakly measured direction.

The general `matrix-projector` operation in [`operate2D`](../src/operate2d.js)
requires an initialized [OpenCV.js module](../src/opencv.js).

See the [implementation](../src/operations2d/unary/MatrixAlgebra2D.js) and the
[operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=matrix-projector-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:matrix-projector). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
