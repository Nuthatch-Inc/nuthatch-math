# Wigner Distribution

<!-- Generated from Chirplet article metadata -->

## Summary

The Wigner–Ville distribution describes a signal in time and frequency. Interference between separated parts of the signal can produce a pattern even at times when the signal itself is zero.

```math
W_f(t,\xi)=\int f(t+\tau/2)f^*(t-\tau/2)e^{-\mathrm{i} 2\pi\xi\tau}\,d\tau
```

## Parameters

- **Analytic Signal** ($\text{analytic}$) — By default Chirplet converts a real input to its analytic signal and leaves a complex input unchanged. Turn this off to use the original samples.
- **Smoothing** ($\mathrm{mode}$) — Choose None, Lag or Lag and time.
- **Lag window** ($h$) — Choose Hann or Rectangular to weight the sample pairs.
- **Lag radius** ($L$) — Each sample in a pair can be up to L samples away from its midpoint.
- **Time radius** ($T$) — Lag and time averages each row with T neighbors on each side, using zeros beyond the record.

## Properties

- **Real values.** The distribution is real even when the input is complex.
- **Interference.** Adding signals produces extra terms in their distribution. These cross-terms can be positive or negative.
- **Frequency scale.** Each step to the right represents half the frequency interval of an ordinary FFT of the same length.

---

<!-- End generated reference -->

<!-- shared:principle -->
To calculate a row, Chirplet pairs samples that lie equal distances
before and after that time. Even two pulses that never overlap can form
a pair. Their contribution appears at the midpoint between them and can
change sign across the row. A negative value indicates interference.
It does not mean the signal has negative power.
<!-- /shared -->

<!-- shared:example -->
## Why can the distribution be nonzero between two impulses?

Put unit impulses at indices 0 and 2 of a four-sample real signal. Leave the other two samples at zero. At index 1 the signal itself vanishes, but the impulses form a pair at equal distances from that index. Use the original samples without forming an analytic signal.

| Frequency bin | Value at index 1 |
| --- | --- |
| 0 | 2.000000 |
| 1 | 0.000000 |
| 2 | -2.000000 |
| 3 | 0.000000 |

The two possible orders of the pair contribute conjugate Fourier terms. Their sum is $2\cos(\pi k/2)$ at bin $k$. The positive and negative values cancel when summed over frequency, consistent with zero signal energy at index 1.
<!-- /shared -->

## Run the calculation

```js
import { computeWignerVille } from '@nuthatch/math/analysis'

const signal = [1, 0, 1, 0]
const { data } = computeWignerVille(signal, undefined, { useAnalytic: false })
console.table([0, 1, 2, 3].map(k => ({
  'Frequency bin': k, 'Value at index 1': data[signal.length + k]
})))
```

The [Wigner–Ville calculation](../src/signals/transforms/wignerVille.js) stores one row of frequency bins per time sample.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=wdf) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#stack:wdf). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
