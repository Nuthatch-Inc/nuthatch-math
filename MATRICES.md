# Inspect the matrix of a linear operation

A matrix entry tells you how much one input sample contributes to one output sample. Column *j* is the response to a unit impulse at input position *j*. Row *i* gives all the weights for output position *i*.

Use `@nuthatch/math/matrices` to inspect individual entries. The library computes the requested values without allocating a dense matrix. For large inputs, use the operator itself to compute the output. Reading every entry of an N × N matrix takes N² calls.

## 1D example — why does the last sample affect the first?

Suppose a filter doubles the current sample and adds the preceding sample. At the first position, which sample comes before it? Circular convolution uses the last sample. Zero extension uses zero.

```js
import { matrix1D } from '@nuthatch/math/matrices'
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [1, 2, 3, 4], zeroCentered: false }
const filter = { real: [2, 1, 0, 0], zeroCentered: false }
const operation = 'convolve'

for (const boundary of ['wrap', 'zero']) {
  const params = { boundary, normalize: 'none' }
  const matrix = matrix1D({ operation, reference: filter, params })
  const row = input.real.map((_, j) => matrix.read(0, j).real)
  const sum = row.reduce((total, weight, j) => total + weight * input.real[j], 0)
  const output = operate1D({ operation, input, secondInput: filter, params })
  console.log(boundary, row, sum, output.real[0])
}
```

The example uses raw filter weights. The default convolution setting would divide them by their sum, which is three.

| Boundary | First row | First output sample |
| --- | --- | --- |
| `wrap` | [2, 0, 0, 1] | 2 × 1 + 4 = 6 |
| `zero` | [2, 0, 0, 0] | 2 × 1 + 0 = 2 |

Here are the complete matrices. In the circulant matrix on the left, each row shifts one place to the right and the last entry wraps to the first column. In the Toeplitz matrix on the right, only the two diagonals occupied by the filter remain.

```text
Circular convolution      Zero outside the signal

[2  0  0  1]              [2  0  0  0]
[1  2  0  0]              [1  2  0  0]
[0  1  2  0]              [0  1  2  0]
[0  0  1  2]              [0  0  1  2]
```

## Read a complex coefficient

```js
import { matrix1D, matrixOperations1D } from '@nuthatch/math/matrices'

console.log(matrixOperations1D)
const matrix = matrix1D({
  operation: 'fft',
  dimension: 4,
  params: { normalization: 'none' },
})
console.log(matrix.rowOrigin, matrix.columnOrigin) // 2 2
console.log(matrix.read(3, 3)) // { real: 0, imag: -1 }
```

Rows and columns use array indices from 0 to `dimension - 1`. The default grid places zero at index 2 in this example. Row 3 therefore represents frequency bin +1, and column 3 represents sample +1. The unscaled forward Fourier coefficient is exp(−2πi × 1 × 1 / 4) = −i. To start both sample and Fourier coordinates at array index 0, set `zeroCentered: false`.

`matrix1D` returns the operation, its resolved parameters, the dimension and origin settings, and a `read(row, column)` function. Each entry has a real and imaginary part. The matrix uses the same parameters and defaults as [Operator 1D](OPERATIONS_1D.md).

| Operation | How to interpret the coefficients |
| --- | --- |
| `fft`, `ifft`, `hartley` | The default divides by √N. Set `normalization` to `'N'` to divide by N or `'none'` to leave the coefficients unscaled. |
| `dct`, `idct` | The orthonormal cosine modes start at index 0, including on a centered sample grid. The inverse uses the transpose. |
| `walsh-hadamard` | Choose `order: 'sequency'` or `order: 'hadamard'` in `params`. When applying the transform again to its coefficients, pass the earlier result’s `transformAxis` as `inputAxis` to identify the input modes. |
| `hankel` | Each column represents a radial sample. The transform averages opposite samples at the same radius. Inverse ring weights include a factor of 1/N². The angular phase factor for order m is (−i)ᵐ for analysis and iᵐ for synthesis. |
| `causal-filter` | Each column contains a shifted copy of the impulse response from rest. The filter starts at the first stored sample, even on a centered grid. |
| `convolve`, `correlate` | The second signal is the fixed `reference`. Its length and origin determine the grid unless you supply matching settings explicitly. Correlation conjugates the reference. |

For convolution and correlation, the matrix retains its own copy of the reference coefficients. Build a new matrix if the filter changes. For correlation with `normalize: 'output-coefficient'`, the scale also depends on the variable input. A single fixed matrix cannot represent that operation. Use `operate1D` to calculate the normalized correlation.

You can inspect the Walsh–Hadamard and Hankel matrix entries without loading WebAssembly or OpenCV. The [operation guide](OPERATIONS_1D.md) explains how to initialize those backends when you want to execute the transforms.

## 2D example — which pixels affect the upper left corner?

Use the same filter on a small image with two rows and three columns. The filter doubles the current pixel and adds the pixel immediately to its left. At the left edge, circular convolution wraps to the last pixel **in the same row**.

```text
Image          Filter
[1  2  3]      [2  1  0]
[4  5  6]      [0  0  0]
```

With the origin at the upper left, the first output pixel is 2 × 1 + 3 = 5. The first pixel of the second row is 2 × 4 + 6 = 14. To see this in the matrix, number the pixels from 0 through 5, reading each row from left to right and starting at the top.

```js
import { matrix2D } from '@nuthatch/math/matrices'

const reference = {
  rows: 2, cols: 3,
  real: [2, 1, 0, 0, 0, 0],
  zeroCentered: false, yAxisMode: 'image'
}
const matrix = matrix2D({ operation: 'convolve', reference, params: { normalize: 'none' } })
const input = [1, 2, 3, 4, 5, 6]
const output = input.map((_, row) =>
  input.reduce((sum, pixel, col) => sum + pixel * matrix.read(row, col).real, 0)
)
console.log(output) // [5, 5, 8, 14, 14, 17]
```

The 6 × 6 matrix contains two copies of the same 3 × 3 circulant matrix. The zero blocks show that this particular filter never mixes the two image rows.

```text
[2  0  1  |  0  0  0]
[1  2  0  |  0  0  0]
[0  1  2  |  0  0  0]
[---------+---------]
[0  0  0  |  2  0  1]
[0  0  0  |  1  2  0]
[0  0  0  |  0  1  2]
```

The matrix reports the image dimensions in `rows` and `cols`. Its own size is `dimension` × `dimension`, where `dimension = rows * cols`. The call `matrix.read(i, j)` returns the complex weight of input pixel `j` at output pixel `i`. To check a whole block, use `matrix.hasNonzero(rowStart, rowEnd, columnStart, columnEnd)`. Each end index is exclusive. In the example, `matrix.hasNonzero(0, 3, 3, 6)` returns `false` for the upper right block.

The list `matrixOperations2D` includes `convolve` and `correlate`. Both use circular boundaries. The reference determines the origin and direction of the Y axis, following the [2D operation conventions](OPERATIONS_2D.md). The matrix keeps its own copy of the coefficients. Correlation conjugates the reference and reverses the direction of each offset.

- Convolution defaults to `filter-standard`, which divides the filter by its sum. Use `none` for the original weights, `output-standard` to divide by the number of pixels or `output-energy` to divide by the square root of that number.
- Correlation defaults to `reference-energy`, which scales the reference to unit energy. Other fixed choices are `none`, `output-standard` and `output-projection`. The last divides by the reference energy. The input-dependent `output-coefficient` option cannot define a fixed matrix.

You can inspect these matrices without WebGL. The array calculation uses 64-bit floating-point values. Chirplet’s matrix view uses the same indexing, the 32-bit samples in the graphics texture and the normalization factor from the actual operation. A nearly canceling filter sum may still be distinguishable from zero at 64-bit precision when the graphics calculation cannot resolve it.
