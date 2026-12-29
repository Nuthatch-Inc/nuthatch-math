# Detective Quantum Efficiency

<!-- Generated from Chirplet article metadata -->

## Summary

Detective quantum efficiency (DQE) measures how well a detector preserves the signal-to-noise ratio (SNR) at each spatial frequency. DQE equals the squared output SNR divided by the squared input SNR.

```math
\mathrm{DQE}(f) = \frac{\bar{d}^2\,\mathrm{MTF}^2(f)}{\bar{q}\,\mathrm{NPS}(f)}
```

## Parameters

- **Quanta (qbar)** ($\bar{q}$) — Mean incident quanta per unit area, the ideal input signal level.
- **Mean Signal (dbar)** ($\bar{d}$) — Large-area mean detector signal (system gain times fluence).

## Properties

- **Output over input SNR²**: DQE is the ratio of output to input signal-to-noise ratio squared at each frequency.
- **Ideal detector**: a photon-counting sensor with $\mathrm{MTF}=1$ and white $\mathrm{NPS}=\bar{d}^2/\bar{q}$ gives $\mathrm{DQE}\approx 1$ at all frequencies.
- **Degradation**: holding the other terms fixed, lower MTF or higher NPS lowers DQE in the affected band.
- **Physical bound**: true efficiency is at most one for the calibrated photon-noise model; finite estimated values may exceed one.

---

<!-- End generated reference -->

<!-- shared:example -->
## How much efficiency is lost when contrast transfer falls by half?

Consider three frequency bins of the same detector. Keep the mean output signal at 2 and the incident fluence at 4 quanta per unit area. First halve the modulation transfer function (MTF) while keeping the noise power spectrum (NPS) fixed. Then double the NPS.

| MTF | NPS | DQE |
| --- | --- | --- |
| 1 | 2 | 0.500000 |
| 0.5 | 2 | 0.125000 |
| 0.5 | 4 | 0.062500 |

For this calibration the squared mean signal divided by fluence is 1, so DQE equals the squared MTF divided by NPS. Halving the MTF reduces the efficiency by a factor of four. Doubling the noise power cuts the remaining efficiency in half.
<!-- /shared -->

## Run the calculation

```js
import { computeDQE } from '@nuthatch/math/imaging'

const transfer = Float64Array.of(1, 0.5, 0.5)
const noise = Float64Array.of(2, 2, 4)
const result = computeDQE(transfer, noise, { meanSignal: 2, quanta: 4 })
console.table(Array.from(result, (DQE, i) => ({ MTF: transfer[i], NPS: noise[i], DQE })))
```

See the [detector noise and efficiency routines](../src/signals/optics2d/detectorNPS.js) for the calculation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=detector-dqe) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:binary:detector-dqe). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
