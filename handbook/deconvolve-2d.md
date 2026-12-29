# Deconvolution (Wiener / Richardson-Lucy)

<!-- Generated from Chirplet article metadata -->

## Summary

Restores a real image with a known Gaussian blur model and either regularized Fourier inversion or a nonnegative iterative estimate.

---

<!-- End generated reference -->

<!-- shared:example -->
## Why can the restored image lose contrast even in the absence of blur?

Choose a centered point spread function with all its weight on a single pixel. Its Fourier transfer function is 1 at every frequency, so the observed image equals the original. Use a 2 × 2 image with a unit value in the left column and zeros in the right column. Vary only the Wiener regularization constant $K$.

| K | Restored bright pixel | Restored dark pixel |
| --- | --- | --- |
| 0 | 1.000000 | 0.000000 |
| 0.25 | 0.800000 | 0.000000 |
| 1 | 0.500000 | 0.000000 |

With this transfer function the Wiener multiplier reduces to $1/(1+K)$. At $K=0.25$ it reduces the bright pixel to 0.8. Increasing $K$ can keep noise under control where the transfer function is small, but it also changes image values where the data are reliable.
<!-- /shared -->

## Run the calculation

```js
import { wienerDeconvolve } from '@nuthatch/math/imaging'

const image = Float64Array.of(1, 0, 1, 0)
const psf = Float64Array.of(0, 0, 0, 1)
console.table([0, 0.25, 1].map(K => {
  const result = wienerDeconvolve(image, psf, 2, 2, { K })
  return { K, 'Restored bright pixel': result[0], 'Restored dark pixel': result[1] }
}))
```

See the [Wiener filter](../src/signals/optics2d/deconvolution.js) for the calculation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=deconvolve-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:deconvolve-2d). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
