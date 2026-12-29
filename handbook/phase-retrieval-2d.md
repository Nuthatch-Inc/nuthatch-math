# Phase Retrieval (Gerchberg-Saxton)

<!-- Generated from Chirplet article metadata -->

## Summary

Phase Retrieval estimates a complex field from its Fourier magnitude and a prescribed shape with unit amplitude. The measurements may be consistent with more than one field.

---

<!-- End generated reference -->

<!-- shared:example -->
## Can a uniform field reveal its absolute phase?

Take a 2 × 2 object with unit amplitude at every pixel. Its unscaled Fourier magnitude is 4 at zero frequency and 0 elsewhere. Start the phase retrieval calculation twice with different random seeds. For each result, measure the amplitude at the first pixel and the largest complex difference between that pixel and any other pixel.

| Seed | Amplitude | Largest difference |
| --- | --- | --- |
| 3 | 1.000000 | 0.000000 |
| 7 | 1.000000 | 0.000000 |

Each estimate is constant across the grid. Multiplying the entire field by $e^{\mathrm{i}\alpha}$ leaves both measured magnitudes unchanged. Even perfect agreement with the measurements cannot determine this common phase. That is why the comparison uses differences within each estimate.
<!-- /shared -->

## Run the calculation

```js
import { computeGerchbergSaxton } from '@nuthatch/math/imaging'

const spectrum = Float64Array.of(4, 0, 0, 0)
const object = new Float64Array(4).fill(1)
console.table([3, 7].map(Seed => {
  const { real, imag } = computeGerchbergSaxton(spectrum, object, 2, 2, { iterations: 2, seed: Seed })
  const differences = real.map((value, i) => Math.hypot(value - real[0], imag[i] - imag[0]))
  return { Seed, Amplitude: Math.hypot(real[0], imag[0]), 'Largest difference': Math.max(...differences) }
}))
```

See the [Gerchberg–Saxton iterations](../src/signals/optics2d/phaseRetrieval.js) for the calculation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=phase-retrieval-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:phase-retrieval-2d). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
