# Compare Signal and FFT

<!-- Generated from Chirplet article metadata -->

## Summary

The Compare view can display a signal and its Fourier transform in two rows. Each column shows the same quantity, such as magnitude or phase, for both rows.

---

<!-- End generated reference -->

<!-- shared:example -->
## How can a short pulse spread across the entire spectrum?

A four-sample signal has value 2 at the first position and zero at the other three. The left numerical column gives the signal. The right one gives the magnitude of its unitary Fourier transform. The index counts samples in one column and frequency bins in the other.

| Index | Signal | Spectrum |
| --- | --- | --- |
| 0 | 2 | 1 |
| 1 | 0 | 1 |
| 2 | 0 | 1 |
| 3 | 0 | 1 |

Only the sample at index zero contributes to the Fourier sum. Its weight is 1 for every bin before normalization. Dividing by the square root of 4 gives magnitude 1 in all four bins. Both representations have total energy 4.
<!-- /shared -->

## Run the calculation

```js
import { computeFFT1D } from '@nuthatch/math'

const signal = [2, 0, 0, 0]
const f = computeFFT1D({ real: signal, zeroCentered: false, normalization: 'rootN' })
console.table(signal.map((Signal, Index) => ({
  Index, Signal, Spectrum: Math.hypot(f.real[Index], f.imag[Index])
})))
```

The [Fourier transform article](fft.md) explains the normalization and the role of phase. The [library entry point](../src/index.js) uses the JavaScript FFT engine.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=compare) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-26, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#handbook:compare). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
