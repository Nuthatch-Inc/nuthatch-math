# Chirplet Transform

<!-- Generated from Chirplet article metadata -->

## Summary

The chirplet transform measures how closely short sections of a signal match frequency sweeps. The Chirplet view can show the response to one sweep rate, the strongest response across several rates or the rate that gives the strongest response.

```math
C_f(t_0, f_0, \sigma, \gamma) = \int f(t)\, g^*_{t_0, f_0, \sigma, \gamma}(t)\, dt
```

## Parameters

- **Chirp Rate** ($\beta$) — In Single rate, a positive value removes a rising sweep. Zero gives the short-time Fourier transform.
- **Window Length** ($M$) — The number of samples in each window. Auto selects 64 for a 256-sample signal.
- **Number of Chirp Rates** ($N_\beta$) — Strongest response and Rate map compare 1 to 65 rates. One rate tests only zero.
- **Maximum Absolute Rate** ($\beta_{\max}$) — The two ends of the search have equal size and opposite signs.
- **Window Type** ($w$) — Signal 1D uses a Gaussian to give samples near the center of each window greater weight.

## Properties

- The **horizontal axis** marks window centers in samples.
- The **vertical axis** shows signed frequency after dechirping, in cycles per sample.
- The readout gives the **magnitude** of the windowed Fourier coefficient before display scaling.

---

<!-- End generated reference -->

<!-- shared:example -->
## Which trial rate removes a frequency sweep?

Take the four complex samples $z[n]=e^{\mathrm{i}\pi n^2/4}$ for $n=0,1,2,3$. For each trial rate $\beta$, multiply the samples by $e^{-\mathrm{i}\pi\beta n^2/4}$. Use all four samples in one rectangular window and measure the magnitude at zero frequency.

| Trial rate | Magnitude at zero frequency |
| --- | --- |
| -1 | 2.828427 |
| 0 | 2.000000 |
| 1 | 4.000000 |

At rate 1 the two phase factors cancel exactly. The four samples are then all 1, so they add to 4 at zero frequency. At the other two rates some of the energy remains at other frequencies.
<!-- /shared -->

## Run the calculation

```js
import { computeChirpletBank } from '@nuthatch/math/analysis'

const phase = [0, 1, 2, 3].map(n => Math.PI * n ** 2 / 4)
const { slices } = computeChirpletBank(phase.map(Math.cos), phase.map(Math.sin), {
  windowLength: 4, hopSize: 4, window: 'rect', zeroCentered: false,
  betaMax: 1, betaCount: 3, retainBank: true
})
console.table(slices.map(s => ({
  'Trial rate': s.beta, 'Magnitude at zero frequency': s.magnitude[0]
})))
```

The [chirplet bank](../src/signals/transforms/chirplet.js) returns a magnitude for each trial rate when the calculation retains all the slices.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=chirplet) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#stack:chirplet). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
