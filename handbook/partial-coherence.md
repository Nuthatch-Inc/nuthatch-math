# Partial Coherence (van Cittert-Zernike)

<!-- Generated from Chirplet article metadata -->

## Summary

Partial Coherence uses the intensity distribution of a light source to estimate how strongly the optical fields at two observation points are correlated as their separation changes.

```math
\mu=\frac{\mathcal F\{I_s\}}{\sum I_s},\qquad \mu(0)=1
```

---

<!-- End generated reference -->

<!-- shared:example -->
## How does a pair of sources change spatial coherence?

Use a 2 × 4 source grid with equal intensity at columns 0 and 2 of the first row and zero elsewhere. Put the origin at the upper left. Compare horizontal samples of the normalized complex degree of coherence.

| Horizontal bin | Real | Imaginary |
| --- | --- | --- |
| 0 | 1.000000 | 0.000000 |
| 1 | 0.000000 | 0.000000 |
| 2 | 1.000000 | 0.000000 |
| 3 | 0.000000 | 0.000000 |

The two sources are separated by half the grid width. At bin $k$ their normalized Fourier sum is $[1+(-1)^k]/2$. The contributions cancel at odd bins and reinforce each other at even bins. The bin at zero separation has value 1 because the calculation divides by total source intensity.
<!-- /shared -->

## Run the calculation

```js
import { vanCittertZernike } from '@nuthatch/math/imaging'

const intensity = Float64Array.of(1, 0, 1, 0, 0, 0, 0, 0)
const { real, imag } = vanCittertZernike(intensity, 2, 4, { zeroCentered: false })
console.table([0, 1, 2, 3].map(k => ({
  'Horizontal bin': k, Real: real[k], Imaginary: imag[k]
})))
```

See the [spatial coherence calculation](../src/signals/optics2d/partialCoherence.js) for the calculation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=partial-coherence) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:partial-coherence). Definition last checked by GPT-6.3 Astra Max on 2026-12-25. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
