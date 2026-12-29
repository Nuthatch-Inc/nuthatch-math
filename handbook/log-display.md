# Log / dB Display

<!-- Generated from Chirplet article metadata -->

## Summary

A chain operation that compresses input magnitude using log, decibel, symmetric-log, or gamma mapping and produces real-valued output.

$$
m=|f|,\quad \mathcal D(f)=D_{\mathrm{mode}}(m)
$$

## Parameters

- **Mode** ($mode$) — log, db, symlog, or gamma, applied to input magnitude.
- **Floor (dB)** ($D$) — Minimum output value in dB mode.
- **Amplitude dB (20 log10)** ($c$) — Use factor 20 for amplitudes; otherwise factor 10 for power or intensity.
- **Gamma** ($gamma$) — Positive finite exponent in gamma mode.
- **Linear Threshold** ($T$) — Positive boundary between linear and logarithmic SymLog mapping.

---

<!-- End generated reference -->

<!-- shared:example -->
## Why does halving a value sometimes give a 6 dB drop and sometimes a 3 dB drop?

Compare the same set of positive ratios under two interpretations. A field amplitude ratio $a$ corresponds to a power ratio $a^2$. A number that already represents power needs no squaring. Use the largest value, 1, as the reference.

| Ratio | Amplitude dB | Power dB |
| --- | --- | --- |
| 1 | 0.000000 | 0.000000 |
| 0.5 | -6.020600 | -3.010300 |
| 0.25 | -12.041200 | -6.020600 |

Halving a field amplitude reduces its power to one quarter. That explains why the amplitude reading at 0.5 agrees with the power reading at 0.25. The two formulas are $20\log_{10}a$ for amplitude and $10\log_{10}p$ for power.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const ratios = [1, 0.5, 0.25]
function db(amplitudes) {
  return operate1D({
    operation: 'decibels', input: { real: amplitudes }, params: { reference: 1, floor: -120 }
  }).real
}
const amplitude = db(ratios)
const power = db(ratios.map(Math.sqrt))
console.table(ratios.map((Ratio, i) => ({ Ratio, 'Amplitude dB': amplitude[i], 'Power dB': power[i] })))
```

The [1D decibel operation](../src/signals/operations/unary/DecibelsOp.js) converts amplitude ratios. Taking the square root of each power ratio gives its equivalent amplitude ratio. This checks the two formulas independently of the [2D display operator](../src/operations2d/unary/LogDisplay2DOp.js).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=log-display) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:log-display). Definition last checked by GPT-6.3 Astra Max on 2026-12-25. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
