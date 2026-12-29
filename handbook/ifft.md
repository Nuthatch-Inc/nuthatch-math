# Inverse FFT

<!-- Generated from Chirplet article metadata -->

## Summary

Combines complex Fourier coefficients to reconstruct a time or spatial signal.

```math
f[n] = \frac{1}{\sqrt{N}} \sum_{k=0}^{N-1} F[k]\,e^{+\mathrm{i} 2\pi kn/N}
```

## Parameters

- **Normalization** ($d$) — Divisor for the inverse sum. None uses a divisor of 1.
- **Fourier Type** ($T$) — Display-only classroom preset for continuous or discrete spectrum and reconstructed-signal plots

## Properties

- **Perfect reconstruction**: $`\mathcal{F}^{-1}\{\mathcal{F}\{f\}\} = f`$ when normalization conventions are consistent.
- **Complex exponential**: Uses $e^{+\mathrm{i}2\pi kn/N}$ (positive exponent).
- **Linearity**: $`\mathcal{F}^{-1}\{aF + bG\} = a\mathcal{F}^{-1}\{F\} + b\mathcal{F}^{-1}\{G\}`$.
- **Same complexity**: $O(N \log N)$ using the FFT algorithm.

---

<!-- End generated reference -->

<!-- shared:principle -->
The inverse fast Fourier transform (IFFT) combines the sinusoids represented
by the spectrum. Each complex coefficient sets a sinusoid's phase and, together
with the inverse normalization, its amplitude. To recover the original $N$
samples, keep all $N$ coefficients in
the original frequency-bin order and choose a matching normalization.
<!-- /shared -->

<!-- shared:example -->
## What signal does a single frequency bin produce?

Use a four-bin spectrum in which bin 1 has coefficient 1 and all other coefficients are zero. Bin 0 represents zero frequency. Each step in the reconstructed signal advances the phase by a quarter turn.

| Index | Real | Imaginary |
| --- | --- | --- |
| 0 | 0.500000 | 0.000000 |
| 1 | 0.000000 | 0.500000 |
| 2 | -0.500000 | 0.000000 |
| 3 | 0.000000 | -0.500000 |

The inverse transform divides by $\sqrt{4}$, so every sample has magnitude 1/2. To obtain a real cosine, the spectrum would also need a matching contribution at the negative frequency in bin 3.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [0, 1, 0, 0], zeroCentered: false }
const { real, imag } = operate1D({ operation: 'ifft', input })
console.table(Array.from(real, (Real, Index) => ({ Index, Real, Imaginary: imag[Index] })))
```

The [inverse Fourier transform](../src/signals/operations/unary/InverseFFTOp.js) implements this operation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=ifft) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:ifft). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
