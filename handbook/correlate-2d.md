# Cross-correlation of sampled images

<!-- Generated from Chirplet article metadata -->

## Summary

2D cross-correlation measures how closely an image matches a reference pattern at each horizontal and vertical shift. It can also apply a single reference row to each row of a matrix.

```math
(f \star m)[p,q] = \sum_{j=0}^{M-1} \sum_{k=0}^{N-1} f[j,k]\,m^*[j-p,\, k-q]
```

## Parameters

- **Normalization** ($norm$) — Scales the output or the reference. By default, a nonzero reference is scaled to unit energy.

## Properties

- **Input order.** Swapping the image and the reference can change the peak location and phase.
- **Conjugate symmetry.** For the raw sum, $`(f \star m)[p,q] = (m \star f)^*[-p,-q]`$. Each coordinate wraps at the corresponding image dimension.
- A peak of $|f \star m|$ gives a candidate displacement. Repeated patterns can give several equal peaks.
- **Relation to convolution.** Reverse the reference along both axes and conjugate it. Convolving with this new image gives the raw cross-correlation.

---

<!-- End generated reference -->

A correlation peak can locate a pattern in an image. The lag at the
peak tells you how far to move the reference to align it with the input.

<!-- shared:definition -->
## Mathematical Definition

Let $M$ be the number of columns and $N$ the number of rows. The operator
evaluates both inputs on this grid. Every displacement compares all $MN$
pairs, wrapping at both edges. The formula uses zero-based indices. With
centered indexing, use the centered coordinates and wrap each axis at
its own length.

```math
(f \star m)[p,q] = \sum_{j=0}^{M-1} \sum_{k=0}^{N-1} f[j,k]\,m^*[j-p,\, k-q]
```

The star on $m$ means complex conjugation. The lag $(p,q)$ moves the
reference by $p$ horizontal and $q$ vertical sample steps. Positive $q$
points up in **Math** coordinates and down in **Image** coordinates.
<!-- /shared -->

<!-- shared:example -->
## Which shift aligns a pattern that straddles an edge?

Let the reference have top row $(2,0,1)$ and bottom row $(0,0,0)$.
The input has top row $(0,0,0)$ and bottom row $(1,2,0)$. Use the
upper-left origin with positive Y downward. Compute the raw sum for
each displacement $(X,Y)$.

| X | Y | Sum |
| --- | --- | --- |
| 0 | 0 | 0 |
| 1 | 0 | 0 |
| 2 | 0 | 0 |
| 0 | 1 | 2 |
| 1 | 1 | 5 |
| 2 | 1 | 2 |

Moving down one row puts both patterns on the bottom row. Moving
right one column then wraps the final 1 to the first column. Both
nonzero entries align and the sum reaches $1^2+2^2=5$.
<!-- /shared -->

## Apply the circular correlation matrix

```js
import { matrix2D } from '@nuthatch/math/matrices'

const pixels = [0, 0, 0, 1, 2, 0]
const reference = {
  rows: 2, cols: 3, real: [2, 0, 1, 0, 0, 0], zeroCentered: false, yAxisMode: 'image'
}
const matrix = matrix2D({
  operation: 'correlate', reference, params: { normalize: 'none' }
})
console.table(Array.from({ length: matrix.dimension }, (_, row) => {
  const sum = pixels.reduce((total, value, col) =>
    total + value * matrix.read(row, col).real, 0)
  return { X: row % 3, Y: Math.floor(row / 3), Sum: sum }
}))
```

<!-- shared:continuous -->
## Continuous Cross-Correlation

For continuous images, integrate over both coordinates.

```math
(f \star m)(x,y) = \int_{-\infty}^{\infty} \int_{-\infty}^{\infty} f(\alpha,\beta)\,m^*(\alpha - x,\, \beta - y)\,d\alpha\,d\beta
```

If $`g(x,y)=m^*(-x,-y)`$, the same integral gives $`f * g`$.

## Alternative Definitions

Roger Easton’s convention conjugates the reference and subtracts the lag
from its coordinates. Some texts conjugate the first
image and add the lag to the reference coordinates. To compare a result
from that convention with the result here, reverse both lag coordinates and
take the complex conjugate.
<!-- /shared -->

## Check the result

The other two horizontal shifts each line up a 1 with a 2. They
give 2, as the table shows. The default unit-energy reference would
divide every sum by $\sqrt{5}$. Both input and reference are real here.

The example reads the real weights of a [fixed-reference
matrix](../src/matrices/operatorMatrix2D.js) and multiplies each row by
the six real samples in top-to-bottom order. This checks the circular
sum without running the WebGL texture operation.

See the [implementation](../src/operations2d/binary/Correlate2DOp.js) and the
[matrix interface](../MATRICES.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=correlate-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:binary:correlate). Equations last checked by GPT-6.3 Astra Max on 2026-12-25. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
