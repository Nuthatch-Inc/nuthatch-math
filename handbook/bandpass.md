# Bandpass filtering of sampled signals

<!-- Generated from Chirplet article metadata -->

## Summary

Passes frequencies within a specified range and attenuates frequencies outside that range.

```math
H_{\text{BP}}[\xi] =
\begin{cases}
1 & \text{if } \xi_L \leq |\xi| \leq \xi_H \\ 0 & \text{otherwise}
\end{cases}
```

## Parameters

- **Low Cutoff** ($\xi_L$) — Lower cutoff frequency (0 to 0.5, normalized)
- **High Cutoff** ($\xi_H$) — Upper cutoff frequency (0 to 0.5, normalized)
- **Shape** ($\text{shape}$) — Filter shape (rectangular=ideal brick-wall, others have smooth roll-off)
- **Rolloff** ($\Delta$) — Transition width for Gaussian and cosine; unused by Butterworth and rectangular.
- **Order** ($n$) — Steepness from 1 to 10. Integer values give conventional Butterworth orders; fractional values interpolate the magnitude profile.

## Properties

- **Frequency selective**: Favors frequencies in $[\xi_L, \xi_H]$.
- **Multiple shapes**: Rectangular (ideal), Gaussian, Butterworth, Cosine.
- **Symmetric**: Passes both $+\xi$ and $-\xi$ in the passband.
- For smooth transitions, **Order** controls how steeply the response changes at the edges of the band. For Gaussian and cosine shapes, **Rolloff** also lets you adjust the width of the transition.

---

<!-- End generated reference -->

A bandpass filter can isolate one oscillation from a background and
higher-frequency fluctuations. An FFT bin represents an integer number
of cycles across the record.

<!-- shared:mask -->
The filter multiplies each Fourier coefficient by a real, nonnegative gain
and takes the inverse fast Fourier transform (FFT). It acts on both real and imaginary input channels, adds no
phase shift, and treats the finite signal as periodic (circular filtering).
Let $q=|\xi|$, where $\xi$ is frequency in cycles per sample.
<!-- /shared -->

<!-- shared:response -->
## Filter responses

Write $a$ and $b$ for the lower and upper cutoffs, with $a\leq b$.
The rectangular shape passes $a\leq q\leq b$ and rejects all other bins.
<!-- /shared -->

<!-- shared:example -->
## Can a band of zero width pass a cosine?

The four samples $(6,2,2,2)$ are the sum of three signals. A
constant contributes 3 everywhere, a cosine contributes $(2,0,-2,0)$
and a faster oscillation contributes $(1,-1,1,-1)$. Their frequencies
are 0, 0.25 and 0.5 cycles per sample.
Set both rectangular band edges to 0.25 cycles per sample.

| Index | Input | Output |
| --- | --- | --- |
| 0 | 6 | 2 |
| 1 | 2 | 0 |
| 2 | 2 | -2 |
| 3 | 2 | 0 |

The edges coincide with the two signed bins $k=\pm1$ because
$|k|/4=0.25$. Both pass. Together they recover the cosine, whose first
and third samples are 2 and $-2$.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [6, 2, 2, 2], zeroCentered: false }
const { real } = operate1D({
  operation: 'bandpass', input, params: { lowCutoff: 0.25, highCutoff: 0.25, shape: 'rectangular' }
})
console.table(Array.from(real, (value, n) => ({
  Index: n, Input: input.real[n], Output: value
})))
```

<!-- shared:butterworth -->
## Butterworth bandpass response

For order $n$, $0\lt a\lt b$ and $q\gt0$, the gain is

$$B(q)=\frac{1}{\sqrt{1+\left|\frac{q^2-ab}{(b-a)q}\right|^{2n}}},
\qquad B(0)=0.$$

The continuous response reaches a gain of 1 at the **geometric center**
$\sqrt{ab}$. If no bin falls at that frequency, the sampled gain stays below 1.
Both cutoffs have gain $1/\sqrt{2}$, approximately −3.01 dB (half power).
Equal ratios below and above the geometric center have equal gain. The
bandwidth is $b-a$.
<!-- /shared -->

## Check the result

Move both edges to 0.26. No bin then lies in the band and the output
vanishes up to roundoff. A longer record provides finer bin spacing.

The [transfer functions](../src/signals/operations/filterShapes.js)
specify the gain at each frequency. Here $n$ denotes order and $\Delta$
the transition width in cycles per sample for shapes that use it.

See the [implementation](../src/signals/operations/unary/BandpassFilterOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=bandpass) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:bandpass). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
