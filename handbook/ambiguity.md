# Ambiguity Function

<!-- Generated from Chirplet article metadata -->

## Summary

The ambiguity function compares a signal with copies of itself that arrive later or have a different frequency. In radar, the delay of an echo tells you about distance. A change in frequency, called a Doppler shift, tells you about motion.

```math
A_f(\tau,\nu)=\int f(t+\tau/2)f^*(t-\tau/2)e^{-\mathrm{i} 2\pi\nu t}\,dt
```

## Parameters

- **Analytic Signal** ($\text{analytic}$) — Turn this on to form an analytic signal from real samples. Turn it off to use the original samples, including any imaginary part.

## Properties

- **Peak at the origin.** At zero delay and zero Doppler shift, the value equals the energy of the signal being analyzed. Other points can share that maximum magnitude.
- **Complex values.** The magnitude measures the strength of the match. The phase can reveal where a pair of pulses occurs in time.
- **Conjugate symmetry**: $`A_f(-\tau,-\nu)=A_f^*(\tau,\nu)`$ for real or complex input.
- **Fourier relation**: Wigner and ambiguity distributions transform the same lag product along different axes.

---

<!-- End generated reference -->

<!-- shared:principle -->
## Continuous definition

```math
A_f(\tau,\nu)=\int f(t+\tau/2)f^*(t-\tau/2)e^{-\mathrm{i} 2\pi\nu t}\,dt.
```

At the origin this equals $\int |f(t)|^2dt$. Holding the Doppler shift
at zero gives the autocorrelation. Holding the delay at zero gives the
Fourier transform of $|f(t)|^2$.
<!-- /shared -->

<!-- shared:example -->
## How much of a pulse overlaps a delayed copy?

Take four real samples, all equal to 1. At zero Doppler shift the calculation adds a product for each overlapping pair. A half-lag of 1 compares samples two positions apart, one on each side of a midpoint. Samples outside the pulse contribute zero.

| Half-lag | Separation | Overlap sum |
| --- | --- | --- |
| 0 | 0 | 4 |
| 1 | 2 | 2 |
| 2 | 4 | 0 |

At zero delay all four samples contribute. A delay of two leaves two pairs, and a delay of four leaves none. The sum at zero delay equals the pulse energy. This example uses the original real samples without constructing an analytic signal.
<!-- /shared -->

## Run the calculation

```js
import { computeAmbiguity } from '@nuthatch/math/analysis'

const signal = [1, 1, 1, 1]
const { magnitude } = computeAmbiguity(signal, undefined, { useAnalytic: false })
console.table([0, 1, 2].map(r => ({
  'Half-lag': r, Separation: 2 * r, 'Overlap sum': magnitude[r * signal.length]
})))
```

The [ambiguity calculation](../src/signals/transforms/ambiguity.js) stores each half-lag in a separate row. The first column represents zero Doppler shift.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=ambiguity) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#stack:ambiguity). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
