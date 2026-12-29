# Circular convolution of images

<!-- Generated from Chirplet article metadata -->

## Summary

2D convolution filters an image by adding shifted copies of it, weighted by the filter kernel. In Chirplet, pixels that cross an edge wrap around to the opposite side.

```math
(f * h)[m,n] = \sum_{j=0}^{M-1} \sum_{k=0}^{N-1} f[j,k]\,h[m-j,\, n-k]
```

## Parameters

- **Normalization** ($norm$) — Choose how to scale the filter or the result. The default divides the filter by its sum so that a constant image stays constant. This requires a nonzero sum.

## Properties

- **Input order.** The raw sum is commutative, so $`f * h = h * f`$. The default normalization treats the second image as the filter.
- **Grouping.** Raw convolution is associative, so $`(f * g) * h = f * (g * h)`$.
- **Separable filters.** When $h[m,n] = h_x[m] \cdot h_y[n]$, one convolution along the rows and another along the columns give the same raw result.
- **Identity.** A unit impulse at the origin leaves the image unchanged.
- **Convolution theorem.** With an unnormalized forward DFT, $`\mathcal{F}\{f * h\} = \mathcal{F}\{f\} \cdot \mathcal{F}\{h\}`$ for the raw sum.

---

<!-- End generated reference -->

Each filter tap adds a weighted copy of the image at a displacement
set by the tap’s coordinates. A circular convolution wraps both axes.

<!-- shared:definition -->
## Mathematical Definition

Let $M$ be the number of columns and $N$ the number of rows. Write the
horizontal coordinate first and the vertical coordinate second. The
formula uses zero-based indices. With centered indexing, use the centered
coordinates and wrap each axis at its own length.

```math
(f * h)[m,n] = \sum_{j=0}^{M-1} \sum_{k=0}^{N-1} f[j,k]\,h[m-j,\, n-k]
```

Reverse the kernel $h$ in both dimensions and slide it over the input $f$.
Multiply the overlapping values and add the products at each position.
<!-- /shared -->

<!-- shared:example -->
## Where does a diagonal tap read across a corner?

Start at the upper left and count down the rows. The top row is
$(1,2,3)$ and the bottom row is $(4,5,6)$. Give the kernel a weight of
2 at $(0,0)$ and 1 at $(1,1)$, with zeros elsewhere. The raw output
adds twice the current value to the value one column left and one row up.

| X | Y | Sum |
| --- | --- | --- |
| 0 | 0 | 8 |
| 1 | 0 | 8 |
| 2 | 0 | 11 |
| 0 | 1 | 11 |
| 1 | 1 | 11 |
| 2 | 1 | 14 |

At $(0,0)$ both coordinates wrap, so the extra contribution comes
from the opposite corner. The sum is $2\times1+6=8$. At $(2,1)$ neither
coordinate wraps and the sum is $2\times6+2=14$.
<!-- /shared -->

## Apply the circular convolution matrix

```js
import { matrix2D } from '@nuthatch/math/matrices'

const pixels = [1, 2, 3, 4, 5, 6]
const reference = {
  rows: 2, cols: 3, real: [2, 0, 0, 0, 1, 0], zeroCentered: false, yAxisMode: 'image'
}
const matrix = matrix2D({
  operation: 'convolve', reference, params: { normalize: 'none' }
})
console.table(Array.from({ length: matrix.dimension }, (_, row) => {
  const sum = pixels.reduce((total, value, col) =>
    total + value * matrix.read(row, col).real, 0)
  return { X: row % 3, Y: Math.floor(row / 3), Sum: sum }
}))
```

<!-- shared:continuous -->
## Continuous Convolution

For a continuous image and filter, integrate over both coordinates.

```math
(f * h)(x,y) = \int_{-\infty}^{\infty} \int_{-\infty}^{\infty} f(\alpha,\beta)\,h(x-\alpha,\,y-\beta)\,d\alpha\,d\beta
```

## Convolution Theorem

With a raw sum and an unnormalized forward DFT, convolution in the
image corresponds to multiplication in the frequency domain.

```math
\mathcal{F}\{f * h\} = \mathcal{F}\{f\} \cdot \mathcal{F}\{h\}
```

An FFT can therefore calculate the result.
For the unitary convention, multiply the
right side by $\sqrt{MN}$.
<!-- /shared -->

<!-- shared:separable -->
## Separable Kernels

A 2D kernel is **separable** if it can be written as an outer product of two 1D kernels.

$$
h[m,n] = h_x[m] \cdot h_y[n]
$$

You can apply such a filter in two steps. Convolve each row with $h_x$,
then convolve each column of that result with $h_y$. Axis-aligned Gaussian
and box filters are examples. Each of the usual horizontal and vertical
Sobel kernels also separates into a smoothing filter along one axis and
a difference filter along the other.
<!-- /shared -->

## Check the result

The input sums to 21 and the kernel sums to 3. Every pixel contributes
with both weights exactly once, so the output sums to 63. The default
filter normalization would divide each entry by 3.

The example reads the real weights of a [fixed-reference
matrix](../src/matrices/operatorMatrix2D.js) and multiplies each row by
the six real samples in top-to-bottom order. This checks the circular
sum without running the WebGL texture operation.

See the [implementation](../src/operations2d/binary/Convolve2DOp.js) and the
[matrix interface](../MATRICES.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=convolve-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:binary:convolve). Equations last checked by GPT-6.3 Astra Max on 2026-12-25. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
