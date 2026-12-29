# Lowpass filtering of sampled signals

<!-- Generated from Chirplet article metadata -->

## Summary

Passes frequencies below the cutoff and attenuates frequencies above it.

```math
H_{\text{LP}}[\xi] =
\begin{cases}
1 & \text{if } |\xi| \leq \xi_c \\ 0 & \text{if } |\xi| \gt \xi_c
\end{cases}
```

## Parameters

- **Cutoff** ($\xi_c$) — Normalized cutoff frequency (0 to 0.5, where 0.5 = Nyquist)
- **Shape** ($\text{shape}$) — Filter shape (rectangular=ideal brick-wall, others have smooth roll-off)
- **Rolloff** ($\Delta$) — Transition width for Gaussian and cosine; unused by Butterworth and rectangular.
- **Order** ($n$) — Steepness from 1 to 10. Integer values give conventional Butterworth orders; fractional values interpolate the magnitude profile.

## Properties

- **Frequency selective**: Attenuates frequencies above $\xi_c$.
- **Multiple shapes**: Rectangular (ideal), Gaussian, Butterworth, Cosine.
- **Symmetric**: Affects both $+\xi$ and $-\xi$.
- **Configurable steepness**: For smooth shapes, Order controls roll-off sharpness.

---

<!-- End generated reference -->

To smooth a periodic signal, retain the slowly varying components.
The gain at zero frequency (DC) determines what happens to the mean.

<!-- shared:mask -->
The filter multiplies each Fourier coefficient by a real, nonnegative gain
and takes the inverse fast Fourier transform (FFT). It acts on both real and imaginary input channels, adds no
phase shift, and treats the finite signal as periodic (circular filtering).
Let $q=|\xi|$, where $\xi$ is frequency in cycles per sample.
<!-- /shared -->

<!-- shared:example -->
## How much of a narrow peak survives smoothing?

The four samples $(6,2,2,2)$ are the sum of three signals. A
constant contributes 3 everywhere, a cosine contributes $(2,0,-2,0)$
and a faster oscillation contributes $(1,-1,1,-1)$. Their frequencies
are 0, 0.25 and 0.5 cycles per sample.
Apply a rectangular lowpass with a cutoff of 0.25 cycles per sample.

| Index | Input | Output |
| --- | --- | --- |
| 0 | 6 | 5 |
| 1 | 2 | 3 |
| 2 | 2 | 1 |
| 3 | 2 | 3 |

The cosine lies on the cutoff and passes with the constant.
Only the alternating term disappears. At sample 0, $3+2=5$. At sample
2, $3-2=1$. The two equal input readings at indices 1 and 2 become
different because filtering combines information from the entire record.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [6, 2, 2, 2], zeroCentered: false }
const { real } = operate1D({
  operation: 'lowpass', input, params: { cutoff: 0.25, shape: 'rectangular' }
})
console.table(Array.from(real, (value, n) => ({
  Index: n, Input: input.real[n], Output: value
})))
```

<!-- shared:response -->
## Filter responses

Write $c$ for the cutoff. The rectangular shape passes $q\leq c$ and rejects
$q\gt c$. At the boundary the gain is exactly 1.

### Butterworth

At positive cutoff $c$ and order $n$, the gain is

$$L(q)=\frac{1}{\sqrt{1+(q/c)^{2n}}}.$$

DC has gain 1. The cutoff has gain $1/\sqrt{2}$, approximately −3.01 dB
(half the input power), at every order. Increasing $n$ steepens the transition.
With cutoff zero, only the DC bin passes.

### Gaussian and cosine

The Gaussian shape is a flat passband followed by a supergaussian tail of width set by $\Delta$.

$$L(q)=\exp\left[-\left(\frac{\max(q-c,0)}{\Delta/2}\right)^{2n}\right].$$

It is not a full Gaussian centered at DC. For cosine, define the taper

```math
C(q;c,\Delta)=\begin{cases}
1 & q\leq c-\Delta/2,\\ \tfrac12\left[1+\cos\left(\pi\frac{q-c+\Delta/2}{\Delta}\right)\right]
  & c-\Delta/2\lt q\lt c+\Delta/2,\\ 0 & q\geq c+\Delta/2.
\end{cases}
```

Then $L(q)=C(q;c,\Delta)^n$. Smooth frequency transitions can reduce ringing
relative to a brick wall. Some ringing can remain.

At cosine cutoff zero, the DC gain is $2^{-n}$. A cosine
transition that extends across DC can attenuate the mean. The other lowpass
shapes preserve DC.
<!-- /shared -->

## Check the result

The mean stays at 3. Subtract the output from the input and the
alternating term reappears. The [highpass example](highpass.md) gives
that term directly with the matching rectangular mask.

The [transfer functions](../src/signals/operations/filterShapes.js)
specify the gain at each frequency. Here $n$ denotes order and $\Delta$
the transition width in cycles per sample for shapes that use it.

See the [implementation](../src/signals/operations/unary/LowpassFilterOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=lowpass) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:lowpass). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
