# Signal Views

<!-- Generated from Chirplet article metadata -->

## Summary

The tabs in the sidebar show different views of a signal or calculation result. Each window can have its own selection and arrangement of views.

---

<!-- End generated reference -->

<!-- shared:example -->
## What can a time plot show that a magnitude spectrum misses?

Place one unit impulse at the start of a four-sample signal and another in a separate signal one sample later. Compare the magnitudes of their unitary Fourier transforms.

| Bin | Earlier | Later |
| --- | --- | --- |
| 0 | 0.5 | 0.5 |
| 1 | 0.5 | 0.5 |
| 2 | 0.5 | 0.5 |
| 3 | 0.5 | 0.5 |

Each signal contributes a single term to each Fourier sum. Delaying the impulse changes the angle of that term at nonzero frequencies and preserves its magnitude. A time plot distinguishes the two positions immediately. A phase plot also reveals the delay.
<!-- /shared -->

## Run the calculation

```js
import { computeFFT1D } from '@nuthatch/math'

function spectrum(real) {
  const f = computeFFT1D({ real, zeroCentered: false, normalization: 'rootN' })
  return f.real.map((x, k) => Math.hypot(x, f.imag[k]))
}
const a = spectrum([1, 0, 0, 0])
const b = spectrum([0, 1, 0, 0])
console.table([0, 1, 2, 3].map(Bin => ({ Bin, Earlier: a[Bin], Later: b[Bin] })))
```

The [FFT implementation](../src/index.js) returns both components. Computing the magnitude discards the phase, which is why the two columns agree.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=signal-views) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#handbook:signal-views). Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
