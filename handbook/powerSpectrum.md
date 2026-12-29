# Power Spectrum

<!-- Generated from Chirplet article metadata -->

## Summary

The power spectrum measures the contribution of each frequency to a signal or image. It depends on the magnitudes of the Fourier coefficients and discards their phases, so different inputs can have the same power spectrum.

$$
P[k]=|F_{\mathrm{unitary}}[k]|^2=\frac{|F_{\mathrm{raw}}[k]|^2}{L}
$$

## Parameters

- **Normalize** ($norm$) — Divide by the total number of samples or pixels so the bins sum to the mean squared magnitude of the input.

## Properties

- **Real and nonnegative**: Both input channels contribute squared magnitude.
- **Symmetry**: Real input gives equal values at opposite frequency bins.
- **Default sum**: The output bins sum to the input sum of squared magnitudes.

---

<!-- End generated reference -->

<!-- shared:example -->
## How is the energy of a single impulse distributed?

Use four samples and put a unit impulse at index 1. Take the squared magnitudes of the unitary Fourier coefficients, with the zero frequency in bin 0.

| Bin | Power |
| --- | --- |
| 0 | 0.250000 |
| 1 | 0.250000 |
| 2 | 0.250000 |
| 3 | 0.250000 |

Each coefficient has magnitude $1/\sqrt{4}$, so its power is 1/4. The four powers add to 1, exactly the energy of the impulse. Moving the impulse to a different sample changes the Fourier phases and leaves this table unchanged.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [0, 1, 0, 0], zeroCentered: false }
const { real } = operate1D({ operation: 'powerSpectrum', input })
console.table(Array.from(real, (Power, Bin) => ({ Bin, Power })))
```

The [power spectrum operator](../src/signals/operations/unary/PowerSpectrumOp.js) implements this operation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=powerSpectrum) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Power Spectrum)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:powerSpectrum). Equations last checked by GPT-6.3 Astra Max on 2026-12-27. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

[Documentation of code correctness (2D operators, Power Spectrum)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:powerSpectrum). Equations last checked by GPT-6.3 Astra Max on 2026-12-27. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
