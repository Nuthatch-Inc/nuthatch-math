# Squaring a complex signal

<!-- Generated from Chirplet article metadata -->

## Summary

Square multiplies each complex sample or pixel by itself. This squares the magnitude and doubles the phase, modulo a full turn.

$$
f^2[x] = (f_{\text{re}}^2 - f_{\text{im}}^2) + \mathrm{i} \cdot 2 f_{\text{re}} f_{\text{im}}
$$

## Properties

- **Nonlinear**: Squaring mixes frequencies. A single cosine contributes DC and a second harmonic.
- **Frequency doubling**: $\cos^2(\omega t) = \frac{1}{2}(1 + \cos(2\omega t))$.
- **Complex**: For complex signals, uses full complex multiplication.
- **Exponent**: Special case of $f^n$ with $n = 2$.

---

<!-- End generated reference -->

Squaring a complex sinusoid doubles its frequency. Squaring a real
cosine also introduces a constant term.

<!-- shared:definition -->
## Mathematical Definition

For a complex sample $f=a+\mathrm{i} b$, expand the product $f\cdot f$.

$$
f^2=(a^2-b^2)+\mathrm{i}(2ab)
$$

For a nonzero sample, squaring squares the magnitude and doubles the
phase. Angles that differ by a whole turn represent the same phase.

```math
f^2=|f|^2\,e^{\mathrm{i}\cdot 2\arg(f)}
```
<!-- /shared -->

<!-- shared:example -->
## What happens to a quarter turn when you square it?

Sample one turn of a unit complex sinusoid at $1,\mathrm{i},-1,-\mathrm{i}$.
Each step advances the phase by $\pi/2$.

| Index | Real | Imaginary |
| --- | --- | --- |
| 0 | 1 | 0 |
| 1 | -1 | 0 |
| 2 | 1 | 0 |
| 3 | -1 | 0 |

Squaring doubles the phase increment to $\pi$. Each output lies
on the real axis and the sign alternates. In contrast, the squared
magnitude of every input is 1.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [1, 0, -1, 0], imag: [0, 1, 0, -1] }
const { real, imag } = operate1D({ operation: 'square', input })
console.table(Array.from(real, (value, n) => ({
  Index: n, Real: value, Imaginary: imag[n]
})))
```

<!-- shared:frequency -->
## Frequency Doubling

Squaring a real cosine produces a doubled-frequency term and a constant (DC) offset.

$$
\cos^2(\omega t) = \frac{1}{2}\bigl(1 + \cos(2\omega t)\bigr)
$$

A complex exponential instead satisfies $`(e^{\mathrm{i}\omega t})^2 = e^{2\mathrm{i}\omega t}`$, with no added DC term. Sampled frequencies wrap at the
sampling rate, so a doubled frequency beyond Nyquist aliases.

More generally, pointwise squaring corresponds to spectrum autoconvolution.
For a finite transform $F[k]=\frac{1}{d}\sum_{n=0}^{N-1}f[n]e^{-2\pi\mathrm{i} kn/N}$,
the precise identity is

```math
\operatorname{DFT}_d\{f^2\}[k]
=\frac{d}{N}\sum_{m=0}^{N-1}F[m]F[(k-m)\bmod N].
```

This is circular convolution of the sampled spectrum. The factor depends on
the selected transform normalization. It is not the squared magnitude spectrum.
<!-- /shared -->

## Check the result

The input completes one cycle in four samples and the output completes
two. The doubled frequency is the Nyquist frequency here. Squaring only
the input’s real part would give $1,0,1,0$, with mean $1/2$.

See the [implementation](../src/signals/operations/unary/SquareOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=square) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Square)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:square). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

[Documentation of code correctness (2D operators, Square)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:square). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
