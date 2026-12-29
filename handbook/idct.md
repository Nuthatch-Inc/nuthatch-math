# Inverse Discrete Cosine Transform

<!-- Generated from Chirplet article metadata -->

## Summary

The inverse discrete cosine transform rebuilds a signal by adding cosine patterns with the weights you supply. Chirplet uses the orthonormal DCT-II for the forward transform and the corresponding DCT-III for the inverse.

$$
f[n]=\frac{C[0]}{\sqrt N}+\sqrt{\frac{2}{N}}\sum_{k=1}^{N-1}C[k]\cos\left(\frac{\pi(n+1/2)k}{N}\right)
$$

---

<!-- End generated reference -->

<!-- shared:example -->
## What does a single nonconstant mode reconstruct?

Use four cosine coefficients and set only mode 1 to 1. The inverse transform samples half a cosine cycle, with the first and last samples half a sample inside the interval.

| Index | Sample |
| --- | --- |
| 0 | 0.653281 |
| 1 | 0.270598 |
| 2 | -0.270598 |
| 3 | -0.653281 |

Each sample is $\cos[\pi(n+1/2)/4]/\sqrt{2}$. Samples at opposite ends cancel in pairs, so the reconstructed signal has zero mean. A nonzero mean would require a coefficient in mode 0.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [0, 1, 0, 0], zeroCentered: false }
const { real } = operate1D({ operation: 'idct', input })
console.table(Array.from(real, (Sample, Index) => ({ Index, Sample })))
```

The [inverse discrete cosine transform](../src/signals/operations/unary/InverseDCTOp.js) implements this operation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=idct) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:idct). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
