# Daubechies Wavelet

<!-- Generated from Chirplet article metadata -->

## Summary

Orthogonal wavelets with compact support and maximum vanishing moments

```math
f(x)=A_0\,\widetilde{\psi}_{\text{db}N}\!\left(\frac{x-x_0}{\sigma}\right)
```

## Parameters

- **Amplitude** ($A_0$) — Signed peak multiplier for the displayed wavelet
- **Center** ($x_0$) — Midpoint of the finite support interval
- **Scale** ($\sigma$) — Dilation factor for the wavelet
- **Wavelet order** ($N$) — Integer number of vanishing moments from 1 through 10 (db1=Haar through db10).

---

<!-- End generated reference -->

<!-- shared:example -->
## Can two vanishing moments survive on a coarse grid?

Take the order-2 Daubechies wavelet with amplitude 1, center 0
and scale 2. Its support runs from $-3$ through 3. The continuous
wavelet integrates to zero against a constant or a straight line.
Check the sampled version by adding its values, then by multiplying
each value by its position and adding again.

| Position | Value |
| --- | --- |
| -3 | 0.000000 |
| -2 | -0.144338 |
| -1 | -0.211325 |
| 0 | 1.000000 |
| 1 | -0.788675 |
| 2 | 0.144338 |
| 3 | 0.000000 |

The values at $-2$ and 2 cancel. The values at $-1$ and 1 add
to $-1$, which cancels the center. For the position-weighted sum,
the outer pair contributes about $0.57735$ and the inner pair
about $-0.57735$. Both sums vanish to rounding on this particular
grid. Shifting or cropping the grid can spoil these cancellations.
<!-- /shared -->

## Calculate the samples

The 16 samples run from -8 to 7. Array index 8 holds the value at $x=0$. The parameter `width` sets the dilation of the wavelet. Its full support length is $(2N-1)$ times this positive scale.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'daubechies-wavelet', dimension: 16,
  params: { amplitude: 1, center: 0, width: 2, order: 2 }
})

console.table([-3, -2, -1, 0, 1, 2, 3].map(x => ({
  Position: x, 'Value': real[8 + x]
})))
```

<!-- shared:support -->
## Support and scale

The generator samples a centered, peak-normalized Daubechies wavelet:

```math
f(x)=A_0\,\widetilde{\psi}_{\text{db}N}\!\left(\frac{x-x_0}{\sigma}\right).
```

Here $N$ is a whole-number order from 1 through 10. The scale $\sigma$
stretches the horizontal coordinate. The support midpoint is $x_0$; an asymmetric
wavelet's largest lobe need not be at that point. Its total support length is
$(2N-1)|\sigma|$, so it is zero outside

```math
\left[x_0-\frac{(2N-1)|\sigma|}{2},\;x_0+\frac{(2N-1)|\sigma|}{2}\right].
```
<!-- /shared -->

<!-- shared:normalization -->
## Definition and normalization

Let $h_k$ be the selected length-$`2N`$ low-pass filter. The scaling function and
wavelet satisfy

$$
\phi(u)=\sqrt{2}\sum_{k=0}^{2N-1}h_k\phi(2u-k),
\qquad
\psi(u)=\sqrt{2}\sum_{k=0}^{2N-1}(-1)^k h_{2N-1-k}\phi(2u-k).
$$

These mother functions have support $[0,2N-1]$. The generator shifts that support to be
centered at zero and normalizes the computed wavelet by its largest sampled
absolute value, $M_N$:

```math
\widetilde{\psi}_{\text{db}N}(t)
=\frac{\psi(t+(2N-1)/2)}{M_N}.
```

The generated formula's $\psi_{\text{db}N}$ symbol denotes this centered,
peak-normalized display profile. It is not the unit-energy mother wavelet used
in an orthonormal transform. Changing scale does not add a $1/\sqrt{|\sigma|}$
factor; with fixed amplitude, the continuous energy scales in proportion to
$|\sigma|$.
<!-- /shared -->

<!-- shared:moments -->
## Mathematical properties

The underlying filters satisfy

$$
\sum_k h_k=\sqrt{2},\qquad
\sum_k h_k h_{k-2m}=\delta_{m0}.
$$

The ideal wavelet has $N$ **vanishing moments**. Multiply the wavelet by
any one of the powers $1,u,\ldots,u^{N-1}$ and integrate over its full
support. The positive and negative contributions cancel.

```math
\int_{-\infty}^{\infty}u^k\psi(u)\,du=0,
\qquad k=0,\ldots,N-1.
```

Every polynomial of degree less than $N$ is a sum of multiples of these
powers. Its contribution therefore cancels too. For example, when $N=2$,
a constant offset and a linear trend both give zero.

Translation, dilation and multiplication by a constant preserve these vanishing
moments. A finite set of plotted samples need not have exactly zero discrete
moments. Orthogonal filter-bank reconstruction also depends on the analysis,
synthesis and boundary rules; displaying this function alone does not perform
a discrete wavelet transform.
<!-- /shared -->

<!-- shared:refinement -->
## Numerical representation

Compact wavelets generally have no elementary formula. The generator computes and
caches a refined wavelet table with 256 intervals per natural-coordinate unit,
then linearly interpolates between samples. Both the scalar calculation and
continuous GPU evaluation use this table. Changing amplitude, center or scale
reuses it.

Interpolation matters most near the sharp turns of the lower orders.
For order 2 at $t=1/1024$, the plotted value is about 0.956. Refining the
wavelet directly at that point gives about 0.916. The difference is about
4% of the normalized peak.

On a comparison grid with 16,384 intervals per unit, the largest differences
were about 0.17% of the peak for order 3 and below 0.08% for orders 4–10.
These measurements apply to that grid. For a discrete wavelet transform,
use the filter coefficients directly.
<!-- /shared -->

<!-- shared:orientation -->
## Haar case and filter orientation

For $N=1$, the generator evaluates the centered Haar wavelet directly:

```math
\widetilde{\psi}_{\text{db}1}(t)=
\begin{cases}
1,&-1/2\le t\lt0,\\ -1,&0\le t\lt1/2,\\ 0,&\text{otherwise}.
\end{cases}
```

There is no interpolation ramp at these jumps. The separate Haar generator uses
its center parameter as the left edge instead of the support midpoint.

For higher orders the filters use the reconstruction orientation. For example,

```math
h_{\text{db}2}=\frac{1}{4\sqrt{2}}
[1+\sqrt{3},\;3+\sqrt{3},\;3-\sqrt{3},\;1-\sqrt{3}].
```

Higher orders provide more vanishing moments and longer support. They are useful
for studying the tradeoff between localization and smoothness.

## Reference

[PyWavelets wavelet definitions and refinement](https://pywavelets.readthedocs.io/en/latest/ref/wavelets.html).
<!-- /shared -->

## How to check the calculation

The [Daubechies generator](../src/signals/generators/wavelets.js) uses a [refined table](../src/signals/generators/compactWaveletSamples.js).
For an independent check, solve the scaling equation at the two
interior integer positions, with $\phi(1)+\phi(2)=1$. The db2
coefficients give $\phi(1)=(1+\sqrt{3})/2$ and
$\phi(2)=(1-\sqrt{3})/2$. Substitute into the wavelet equation
at $u=3/2$ to obtain $\sqrt{3}$ before peak normalization. The
center row therefore has value 1. The tabulated values approximate
a wavelet profile. They are not the coefficients of a discrete
wavelet transform.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=daubechies-wavelet) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:daubechies-wavelet). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
