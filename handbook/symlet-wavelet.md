# Symlet Wavelet

<!-- Generated from Chirplet article metadata -->

## Summary

Compact, orthogonal wavelets designed for improved symmetry

```math
f(x)=A_0\,\widetilde{\psi}_{\text{sym}N}\!\left(\frac{x-x_0}{\sigma}\right)
```

## Parameters

- **Amplitude** ($A_0$) — Signed peak multiplier for the displayed wavelet
- **Center** ($x_0$) — Midpoint of the finite support interval
- **Scale** ($\sigma$) — Scale parameter controlling time dilation
- **Order** ($N$) — Integer Symlet order from 2 through 10; determines smoothness and support length.

---

<!-- End generated reference -->

<!-- shared:example -->
## Does a nearly symmetric wavelet give equal values on both sides?

Take the order-4 Symlet with amplitude 1, center 0 and scale 2.
The support extends seven samples to each side. Compare the values
at equal distances on either side of the center.

| Position | Value |
| --- | --- |
| -7 | 0.000000 |
| -4 | 0.015419 |
| -2 | -0.084601 |
| -1 | 0.703582 |
| 0 | -0.975743 |
| 1 | 0.373121 |
| 2 | 0.084992 |
| 4 | -0.034338 |
| 7 | 0.000000 |

The samples at $-1$ and 1 are both positive, but the left one
is almost twice as large. At $-2$ and 2 even the signs differ.
The center locates the midpoint of the support. Neither an exact
mirror axis nor the peak has to occur there.
<!-- /shared -->

## Calculate the samples

The 16 samples run from -8 to 7. Array index 8 holds the value at $x=0$. The parameter `width` sets the dilation of the wavelet. Its full support length is $(2N-1)$ times this positive scale.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'symlet-wavelet', dimension: 16,
  params: { amplitude: 1, center: 0, width: 2, order: 4 }
})

console.table([-7, -4, -2, -1, 0, 1, 2, 4, 7].map(x => ({
  Position: x, 'Value': real[8 + x]
})))
```

<!-- shared:support -->
## Support and scale

The generator samples a centered, peak-normalized Symlet wavelet:

```math
f(x)=A_0\,\widetilde{\psi}_{\text{sym}N}\!\left(\frac{x-x_0}{\sigma}\right).
```

Here $N$ is a whole-number order from 2 through 10. The scale $\sigma$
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
\widetilde{\psi}_{\text{sym}N}(t)
=\frac{\psi(t+(2N-1)/2)}{M_N}.
```

The generated formula's $\psi_{\text{sym}N}$ symbol denotes this centered,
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

The ideal wavelet has $N$ **vanishing moments**. This means that when
you multiply it by any of the powers $1,u,\ldots,u^{N-1}$ and integrate
over the whole wavelet, the result is zero.

```math
\int_{-\infty}^{\infty}u^k\psi(u)\,du=0,
\qquad k=0,\ldots,N-1.
```

For example, when $N=2$, both a constant offset and a linear trend
contribute zero. More generally, any polynomial of degree less than $N$
is a sum of multiples of those powers, so its contribution also cancels.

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
## Symmetry and orientation

Starting at order 4, Symlets choose a different spectral factor from the
usual Daubechies family to improve symmetry. They have $2N$ filter
coefficients and $N$ vanishing moments.
“Nearly symmetric” does not mean exactly symmetric or exactly linear phase;
it does not guarantee that a denoising procedure preserves every edge.

The refinement uses reconstruction low-pass coefficients (the `rec_lo` order
in PyWavelets). Its orientation and sign therefore agree with the standard
reconstruction mother wavelet before centering and peak normalization. With
these conventions, sym2 matches db2 and sym3 matches db3 to the precision
of the published coefficients. A negative scale reflects the displayed
profile; a negative amplitude reverses its sign.

## Reference

[PyWavelets wavelet definitions and refinement](https://pywavelets.readthedocs.io/en/latest/ref/wavelets.html).
<!-- /shared -->

## How to check the calculation

The [Symlet generator](../src/signals/generators/wavelets.js) uses reconstruction coefficients
in a [refinement calculation](../src/signals/generators/compactWaveletSamples.js).
For a check, reflect the scale from 2 to $-2$. The value at position
1 then equals the old value at $-1$. To reproduce the amplitudes from
the filter, solve the scaling equation at integer positions 1 through
6, setting the sum of those six values to 1. Apply the wavelet
equation at $u=3.5+x/2$ and divide by the peak magnitude on the
refined grid, about 1.5171664. Coarser sampling can miss that peak.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=symlet-wavelet) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:symlet-wavelet). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
