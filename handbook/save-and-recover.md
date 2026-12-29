# Keeping enough information to recover a signal

<!-- Generated from Chirplet article metadata -->

## Summary

Chirplet can save editable files in the browser or on your computer. Recovery drafts can restore work after an interruption, and export formats let you share results with other software.

---

<!-- End generated reference -->

<!-- shared:example -->
## What can you recover from a column of magnitudes?

Consider two samples whose real parts are 3 and −3. Both have imaginary part 4. Compare saving only the magnitude with keeping both the magnitude and the phase.

| Real | Magnitude | Recovered real |
| --- | --- | --- |
| 3 | 5 | 3.000000 |
| -3 | 5 | -3.000000 |

If the saved file contains only the middle column, there is no way to tell which original real part was negative. Including the phase allows the real part to be recovered as the magnitude times the cosine of the phase. Recovering the samples still does not tell you which formula produced them.
<!-- /shared -->

## Run the calculation

```js
import { toCartesian, toPolar } from '@nuthatch/math/complex'

const input = { real: [3, -3], imag: [4, 4] }
const polar = toPolar(input)
const restored = toCartesian(polar)
console.table(input.real.map((Real, i) => ({
  Real, Magnitude: polar.magnitude[i], 'Recovered real': restored.real[i]
})))
```

The [coordinate conversions](../src/complex.js) work on numerical arrays. The calling application handles files. To repeat the original calculation, keep the input data, operations and parameter values as well as any exported results.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=save-and-recover) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#handbook:save-and-recover). Definition last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
