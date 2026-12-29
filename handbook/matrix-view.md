# Read the Matrix View

<!-- Generated from Chirplet article metadata -->

## Summary

The Matrix view displays individual samples or calculation results in rows and columns. For supported operations, it also shows the weights that determine each output value.

---

<!-- End generated reference -->

<!-- shared:example -->
## Which samples cancel in the second frequency bin?

For a four-sample transform with indexing that starts at zero, the second row of the unscaled Fourier matrix corresponds to bin 1. Multiply each entry of this row by the corresponding sample of the signal 2, 3, 2, 1.

| Column | Real | Imaginary |
| --- | --- | --- |
| 0 | 2 | 0 |
| 1 | 0 | -3 |
| 2 | -2 | 0 |
| 3 | 0 | 1 |

The real contributions cancel. The imaginary contributions sum to −2, so the coefficient in bin 1 is purely imaginary. The table shows contributions after multiplication by the samples. The matrix weights alone all have magnitude 1.
<!-- /shared -->

## Run the calculation

```js
import { matrix1D } from '@nuthatch/math/matrices'

const row = matrix1D({
  operation: 'fft', dimension: 4, zeroCentered: false,
  params: { normalization: 'none' }
})
console.table([2, 3, 2, 1].map((value, Column) => {
  const w = row.read(1, Column)
  return { Column, Real: w.real * value, Imaginary: w.imag * value }
}))
```

The [matrix interface](../src/matrices.js) computes the requested entry on demand. The [matrix guide](../MATRICES.md) also shows how to read the weights of convolution and correlation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=matrix-view) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#handbook:matrix-view). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
