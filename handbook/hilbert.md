# Hilbert Transform

<!-- Generated from Chirplet article metadata -->

## Summary

The Hilbert transform shifts positive frequencies by −90° and negative frequencies by +90°. Chirplet sets the DC component and any Nyquist bin to zero in the transform. For a real input, the analytic signal has the input as its real part and the Hilbert transform as its imaginary part.

```math
\mathcal F\{\hat H f\}[k]=-\mathrm{i} s[k]F[k]
```

## Parameters

- **Analytic Signal** ($analytic$) — Return f + i·Ĥf.

## Properties

- **Phase shift**: −90° at positive frequencies, +90° at negative frequencies.
- **Discrete endpoints**: DC and the even-length Nyquist bin are removed in ordinary mode.
- **Analytic mode**: Doubles positive frequencies, removes negative frequencies and retains the endpoints.

---

<!-- End generated reference -->

<!-- shared:example -->
## Which way does a cosine shift?

Sample one period of a cosine at four equally spaced points starting at its maximum. The Hilbert transform gives a sine wave with the same frequency and amplitude.

| Index | Cosine | Hilbert transform |
| --- | --- | --- |
| 0 | 1 | 0.000000 |
| 1 | 0 | 1.000000 |
| 2 | -1 | 0.000000 |
| 3 | 0 | -1.000000 |

The output reaches its positive maximum at index 1, a quarter period after the input maximum. The sign at index 1 distinguishes a sine from its negative.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [1, 0, -1, 0], zeroCentered: false }
const { real } = operate1D({ operation: 'hilbert', input })
console.table(input.real.map((Cosine, Index) => ({
  Index, Cosine, 'Hilbert transform': real[Index]
})))
```

The [Hilbert transform](../src/signals/operations/unary/HilbertTransformOp.js) implements this operation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=hilbert) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-26, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:hilbert). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
