# Color Maps and Scales

<!-- Generated from Chirplet article metadata -->

## Summary

A color map assigns colors to sample values. The display scale determines which differences stand out, making it possible to distinguish positive and negative values or see faint features next to bright ones.

---

<!-- End generated reference -->

<!-- shared:example -->
## How far below the peak is a faint feature?

Suppose a field has maximum amplitude 1. Three positions have amplitudes 1, 0.1 and 0.01. The intensity column gives the square of the amplitude at each position. The last column gives the level relative to the peak in decibels.

| Amplitude | Intensity | dB |
| --- | --- | --- |
| 1 | 1 | 0.000 |
| 0.1 | 0.0100 | -20.000 |
| 0.01 | 0.0001 | -40.000 |

A factor of ten in amplitude corresponds to a factor of one hundred in intensity. Multiplying the base-10 logarithm of the amplitude ratio by 20 gives the same level as multiplying the logarithm of the intensity ratio by 10. The last two features are much easier to distinguish on a scale with equal spacing for equal changes in decibels.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const real = [1, 0.1, 0.01]
const levels = operate1D({ operation: 'decibels', input: { real } })
console.table(real.map((Amplitude, i) => ({
  Amplitude, Intensity: Amplitude ** 2, dB: levels.real[i]
})))
```

The [decibel calculation](../src/signals/operations/unary/DecibelsOp.js) uses a reference amplitude of 1 by default. A display that takes its reference from the data needs a nonzero peak.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=color-scales) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#handbook:color-scales). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
