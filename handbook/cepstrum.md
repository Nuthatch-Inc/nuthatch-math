# Cepstrum

<!-- Generated from Chirplet article metadata -->

## Summary

A cepstrum can help you spot an echo. An echo introduces a repeating pattern in the spectrum. Taking the logarithm of the spectral magnitude and then computing its inverse Fourier transform can reveal a peak at the echo delay. The complex cepstrum also uses the unwrapped phase.

```math
c[n] = \operatorname{IDFT}\left\{\ln\max\!\left(|F[k]|,10^{-10}\right)\right\}
```

## Parameters

- **Complex** ($complex$) — Include unwrapped spectral phase, with the circular-delay phase ramp removed. In 2D, unwrap along x, then y.

## Properties

- **Real cepstrum**: Log-magnitude mode is real and even for real input. General complex input can give complex output.
- **Quefrency**: The output coordinate measures a delay in samples for a time signal or an offset in pixels for a sampled image.
- **Multiplicative structure**: Log magnitude turns a product of nonzero spectra into a sum.
- **Phase-sensitive mode**: Unwrapped phase distinguishes minimum- and maximum-phase structure; circular delay is removed.

---

<!-- End generated reference -->

<!-- shared:principle -->
## Real Cepstrum

For a length-N real signal, the standard real cepstrum is

```math
F[k]=\sum_{n=0}^{N-1}f[n]e^{-\mathrm{i} 2\pi kn/N},\qquad
c_r[n]=\frac{1}{N}\sum_{k=0}^{N-1}\log|F[k]|\,e^{\mathrm{i} 2\pi kn/N}.
```

This uses **log magnitude**, not log power. The logarithm is natural (base e).
Chirplet's internal forward FFT has no divisor and its inverse divides by N,
independently of the standalone FFT operator's unitary default. In 2D the
inverse divides by the total number of pixels.
<!-- /shared -->

<!-- shared:example -->
## Where does a two-sample echo appear?

Start with an impulse of amplitude 2 and an echo of amplitude 1 two samples later. The four samples are $[2,0,1,0]$. Their Fourier magnitudes alternate between 3 and 1, so the natural logarithms alternate between $\log 3$ and zero.

| Index | Real cepstrum |
| --- | --- |
| 0 | 0.549306 |
| 1 | 0.000000 |
| 2 | 0.549306 |
| 3 | 0.000000 |

The inverse transform averages the four logarithms at index 0. At index 2 the weights alternate in sign, but only the even positions contribute. Both values therefore equal $(\log 3)/2$. The peak away from the origin identifies the echo delay in samples.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [2, 0, 1, 0], zeroCentered: false }
const { real } = operate1D({ operation: 'cepstrum', input })
console.table(Array.from(real, (value, Index) => ({ Index, 'Real cepstrum': value })))
```

The [cepstrum operator](../src/signals/operations/unary/CepstrumOp.js) implements this operation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=cepstrum) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Cepstrum)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:cepstrum). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D operators, Cepstrum)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:cepstrum). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
