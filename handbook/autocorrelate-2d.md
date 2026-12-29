# Autocorrelation of a sampled image

<!-- Generated from Chirplet article metadata -->

## Summary

2D autocorrelation compares an image with shifted copies of itself. The unnormalized value at zero shift gives the energy of the image. Other peaks can reveal a repeating pattern.

```math
R_{ff}[p,q] = \sum_{j=0}^{M-1} \sum_{k=0}^{N-1} f[j,k]\,f^*[j-p,\, k-q]
```

## Parameters

- **Normalization** ($norm$) — Scales the raw lag sums. In the default coefficient mode, a nonzero input gives one at zero lag.

## Properties

- No lag has a larger magnitude than zero lag. Other lags can tie with it.
- Opposite lags give complex conjugates, $`R_{ff}[-p,-q] = R_{ff}^*[p,q]`$. For a real image the two values are equal.
- The raw value at zero lag is the energy of the image, $R_{ff}[0,0] = \sum_{j,k} |f[j,k]|^2$.
- For the raw circular sum and an unnormalized forward DFT, $`\mathcal{F}\{R_{ff}\}=|F[u,v]|^2`$.

---

<!-- End generated reference -->

Autocorrelation records how strongly an image overlaps its shifted
copy. Pairs of bright points contribute at lags that measure their
separation.

<!-- shared:definition -->
## Mathematical Definition

Use $M$ columns and $N$ rows. The lag $(p,q)$ gives the horizontal and
vertical displacement of the copy in sample steps.

```math
R_{ff}[p,q] = \sum_{j=0}^{M-1} \sum_{k=0}^{N-1} f[j,k]\,f^*[j-p,\, k-q]
```

Both copies come from the same image, so $R_{ff} = f \star f$. The star
on the second factor in the sum means complex conjugation. The copy wraps
at the edges of the image, so every lag includes $MN$ products. The result
has the same dimensions as the input.
<!-- /shared -->

<!-- shared:example -->
## Can you read the separation of two spots from the correlation?

Use three columns and two rows, with the origin at the upper left
and positive Y downward. Put 1 at $(0,0)$ and 2 at $(1,1)$. All other
pixels are zero. The table gives the raw sum for each lag $(X,Y)$.

| X | Y | Sum |
| --- | --- | --- |
| 0 | 0 | 5 |
| 1 | 0 | 0 |
| 2 | 0 | 0 |
| 0 | 1 | 0 |
| 1 | 1 | 2 |
| 2 | 1 | 2 |

At zero lag the spots contribute $1^2+2^2=5$. At $(1,1)$ the
weaker spot moves onto the stronger spot, giving $2\times1=2$. The
reverse displacement $(-1,-1)$ wraps to $(2,1)$, giving another 2.
<!-- /shared -->

## Correlate the image with itself

```js
import { matrix2D } from '@nuthatch/math/matrices'

const pixels = [1, 0, 0, 0, 2, 0]
const reference = {
  rows: 2, cols: 3, real: pixels, zeroCentered: false, yAxisMode: 'image'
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
## Continuous Autocorrelation

For a continuous image of finite energy, replace the sum by an integral
over the plane. Let $\mathbf r$ be a position in the image and let
$\mathbf d=(x,y)$ be the displacement of the copy. At position $\mathbf r$,
the shifted copy has the value that the original image had at
$\mathbf r-\mathbf d$.

```math
R_{ff}(\mathbf d)=\int_{\mathbb R^2} f(\mathbf r)\,
 \overline{f(\mathbf r-\mathbf d)}\,d^2\mathbf r.
```

## Wiener–Khinchin Theorem

The raw circular autocorrelation and the squared magnitude of the unnormalized forward DFT form a Fourier transform pair.

```math
\mathcal{F}\{R_{ff}\} = |F[u,v]|^2 = S_{ff}[u,v]
```

Here $F$ is the unnormalized forward DFT. Its squared magnitude gives
the energy spectrum of the sampled image. To express a physical power
spectral density, you also need the sample spacing and the size of the
observed region. With unitary forward transforms, the corresponding
identity is $`\mathcal{F}_u\{R_{ff}\}=\sqrt{MN}\,|F_u|^2`$.
<!-- /shared -->

## Check the result

A cross-correlation with the image as its own reference gives
autocorrelation. The sum over all lags is $5+2+2=9$, the square of the
sum of the original pixels. For coefficient normalization divide every
entry by the zero-lag energy, 5.

The example reads the real weights of a [fixed-reference
matrix](../src/matrices/operatorMatrix2D.js) and multiplies each row by
the six real samples in top-to-bottom order. This checks the circular
sum without running the WebGL texture operation.

See the [implementation](../src/operations2d/unary/Autocorrelate2DOp.js) and the
[matrix interface](../MATRICES.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=autocorrelate-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:autocorrelate). Equations last checked by GPT-6.3 Astra Max on 2026-12-25. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
