# Highpass filtering of sampled signals

<!-- Generated from Chirplet article metadata -->

## Summary

Passes frequencies above the cutoff and attenuates frequencies below it.

```math
H_{\text{HP}}[\xi] =
\begin{cases}
0 & \text{if } |\xi| \leq \xi_c \\ 1 & \text{if } |\xi| \gt \xi_c
\end{cases}
```

## Parameters

- **Cutoff** ($\xi_c$) — Normalized cutoff frequency (0 to 0.5, where 0.5 = Nyquist)
- **Shape** ($\text{shape}$) — Filter shape (rectangular=ideal brick-wall, others have smooth roll-off)
- **Rolloff** ($\Delta$) — Transition width for Gaussian and cosine; unused by Butterworth and rectangular.
- **Order** ($n$) — Steepness from 1 to 10. Integer values give conventional Butterworth orders; fractional values interpolate the magnitude profile.

## Properties

- **Frequency selective**: Attenuates frequencies below $\xi_c$.
- **Butterworth**: The squared lowpass and highpass gains add to 1 at every bin.
- **Multiple shapes**: Rectangular (ideal), Gaussian, Butterworth, Cosine.
- **Symmetric**: Affects both $+\xi$ and $-\xi$.

---

<!-- End generated reference -->

A highpass filter can isolate rapid changes superimposed on a
slowly varying signal. At zero frequency (DC) the rectangular highpass
removes the mean.

<!-- shared:mask -->
The filter multiplies each Fourier coefficient by a real, nonnegative gain
and takes the inverse fast Fourier transform (FFT). It acts on both real and imaginary input channels, adds no
phase shift, and treats the finite signal as periodic (circular filtering).
Let $q=|\xi|$, where $\xi$ is frequency in cycles per sample.
<!-- /shared -->

<!-- shared:example -->
## Which part of the signal alternates at every sample?

The four samples $(6,2,2,2)$ are the sum of three signals. A
constant contributes 3 everywhere, a cosine contributes $(2,0,-2,0)$
and a faster oscillation contributes $(1,-1,1,-1)$. Their frequencies
are 0, 0.25 and 0.5 cycles per sample.
Set the cutoff of a rectangular highpass to 0.25 cycles per sample.

| Index | Input | Output |
| --- | --- | --- |
| 0 | 6 | 1 |
| 1 | 2 | -1 |
| 2 | 2 | 1 |
| 3 | 2 | -1 |

The gain is zero at the cutoff. The constant and the cosine disappear.
Only the component at 0.5 cycles per sample survives. This frequency,
called the Nyquist frequency, changes sign at every step.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [6, 2, 2, 2], zeroCentered: false }
const { real } = operate1D({
  operation: 'highpass', input, params: { cutoff: 0.25, shape: 'rectangular' }
})
console.table(Array.from(real, (value, n) => ({
  Index: n, Input: input.real[n], Output: value
})))
```

<!-- shared:response -->
## Filter responses

Write $c$ for the cutoff. The rectangular shape rejects $q\leq c$ and passes
$q\gt c$. In particular, a bin exactly at the cutoff belongs to the lowpass side.

### Butterworth

At positive frequency magnitude $q$ and order $n$, use

$$H(q)=\frac{1}{\sqrt{1+(c/q)^{2n}}},\qquad H(0)=0.$$

For a positive cutoff, the gain there is $1/\sqrt{2}$, approximately −3.01 dB
(half the input power), at every order. Increasing $n$ steepens the transition.
With cutoff zero, DC is still rejected and every nonzero bin passes.

The Butterworth lowpass and highpass are **power-complementary**. Their squared gains sum to one.

$$L(q)^2+H(q)^2=1.$$

Adding their outputs generally changes the signal. For example, a tone at a
positive cutoff has gain $1/\sqrt{2}$ in each output and $\sqrt{2}$ in the
sum. At cutoff zero, the lowpass keeps only the mean and the highpass keeps
everything else, so the sum recovers the input.

### Other shapes

Rectangular, Gaussian and cosine highpass use $H(q)=1-L(q)$, with the
corresponding lowpass shape, cutoff, rolloff and steepness. Those pairs are
amplitude-complementary. Adding their filtered outputs recovers the input.
See Lowpass Filter for the exact Gaussian and cosine profiles.

For cosine, a transition extending across DC can leave a nonzero mean.
At cutoff zero its DC gain is $1-2^{-n}$. Choose a cutoff at least
$\Delta/2$ to reject DC completely. The other highpass shapes always
reject DC, including at cutoff zero.
<!-- /shared -->

## Check the result

The four outputs add to zero. Subtracting them from the original
array gives the [rectangular lowpass result](lowpass.md). This
reconstruction relies on matching the two masks.

The [transfer functions](../src/signals/operations/filterShapes.js)
specify the gain at each frequency. Here $n$ denotes order and $\Delta$
the transition width in cycles per sample for shapes that use it.

See the [implementation](../src/signals/operations/unary/HighpassFilterOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=highpass) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:highpass). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
