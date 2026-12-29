# Haar Wavelet

<!-- Generated from Chirplet article metadata -->

## Summary

Simplest wavelet; piecewise constant step function for multi-resolution analysis

```math
\psi(x) = A_0 \cdot \begin{cases} 1 & x_0 \leq x \lt x_0 + W/2 \\ -1 & x_0 + W/2 \leq x \lt x_0 + W \\ 0 & \text{otherwise} \end{cases}
```

## Parameters

- **Amplitude** ($A_0$) — Height of the step function
- **Center** ($x_0$) — Left edge position of the wavelet
- **Support width** ($W$) — Total width of the wavelet support

---

<!-- End generated reference -->

<!-- shared:example -->
## Which half of a Haar wavelet includes the midpoint?

Use a Haar wavelet of amplitude 1 with left edge 1 and width 4.
Its positive interval starts at 1. Its negative interval starts
halfway along the support, at 3.

| Position | Value |
| --- | --- |
| 0 | 0 |
| 1 | 1 |
| 2 | 1 |
| 3 | -1 |
| 4 | -1 |
| 5 | 0 |
| 6 | 0 |

The midpoint belongs to the negative interval. The right edge,
at 5, belongs to neither half. There are two samples of each sign,
so their sum is zero. A constant signal multiplied by this wavelet
also sums to zero over the full grid.
<!-- /shared -->

## Calculate the samples

With `zeroCentered: false`, the 8 sample positions run from 0 to 7. Each position equals its array index. For this generator `center` names the left edge of the support.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'haar-wavelet', dimension: 8, zeroCentered: false,
  params: { amplitude: 1, center: 1, width: 4 }
})

console.table([0, 1, 2, 3, 4, 5, 6].map(x => ({
  Position: x, 'Value': real[x]
})))
```

<!-- shared:definition -->
## Formula

```math
\psi(x) = A_0 \cdot \begin{cases}
1 & x_0 \leq x \lt x_0 + \frac{W}{2} \\ -1 & x_0 + \frac{W}{2} \leq x \lt x_0 + W \\ 0 & \text{otherwise}
\end{cases}
```

## Key Properties

The unit Haar wavelet takes the values +1 and −1 on adjacent half-intervals and zero outside them. Its normalized dyadic dilations and translations form a complete orthonormal basis for square-integrable functions on the real line. [Alfréd Haar](https://mathshistory.st-andrews.ac.uk/Biographies/Haar/) introduced it in his 1909 thesis.

**Key characteristics:**

- **Compact support**: Non-zero only on $[x_0, x_0 + W]$
- **Orthogonal basis**: Properly normalized dyadic scales and integer translations are orthogonal; arbitrary shifts and scales need not be
- **One vanishing moment**: Its integral is zero, so it cancels a constant over its full support
- **Discontinuous**: Has jump discontinuities (poor smoothness)

## Scaling Function

The Haar scaling function (father wavelet) is simply a box:

```math
\phi(x) = \begin{cases} 1 & 0 \leq x \lt 1 \\ 0 & \text{otherwise} \end{cases}
```
<!-- /shared -->

<!-- shared:transform -->
## Discrete Wavelet Transform

Group the samples into neighboring pairs. For each pair, add the two
values to get the low-pass result. Subtract the second from the first
to get the high-pass result. In the orthonormal Haar transform, divide
both results by $\sqrt{2}$.

For example, a pair of samples with values 1 and 1 gives a low-pass
coefficient of $2/\sqrt{2}=\sqrt{2}$ and a high-pass coefficient of 0.
The zero tells you the samples agree. Processing all pairs takes
$O(N)$ operations for $N$ samples.

```
Low-pass:  c[k] = (x[2k] + x[2k+1]) / sqrt(2)
High-pass: d[k] = (x[2k] - x[2k+1]) / sqrt(2)
```
<!-- /shared -->

<!-- shared:normalization -->
## Normalization and Parameter Domain

The mother wavelet has $A_0=1$, $x_0=0$ and $W=1$. It has unit energy.
For general positive support width, the generator preserves the step height:

```math
\int\psi(x)\,dx=0,\qquad \int|\psi(x)|^2\,dx=A_0^2 W.
```

To preserve unit energy when changing width, choose $|A_0|=1/\sqrt{W}$.
An orthonormal Haar basis uses the mother wavelet $\psi_0$ in the family
$2^{m/2}\psi_0(2^m x-k),\ m,k\in\mathbb{Z}$, where $m$ is the scale index and $k$ is the translation index. Arbitrary amplitudes, widths
and translations do not automatically form an orthonormal basis.

Amplitude and left-edge position must be finite. Support width must be finite
and strictly positive. A zero amplitude gives the zero function.
At the left edge the value is $A_0$, at the midpoint it is $-A_0$,
and at the right endpoint it is zero. These half-open intervals are also shown
in the generated equation. Finite sampling may include unequal numbers of
positive and negative samples, so its discrete mean need not be exactly zero.
<!-- /shared -->

<!-- shared:fourier -->
## Fourier Transform

Using $`\hat\psi(\omega)=\int\psi(x)e^{-\mathrm{i}\omega x}\,dx`$:

```math
\hat\psi(\omega)=\mathrm{i} A_0 W\,
 e^{-\mathrm{i}\omega(x_0+W/2)}
 \frac{\sin^2(\omega W/4)}{\omega W/4},
\qquad \hat\psi(0)=0.
```

This follows by integrating the positive and negative half-intervals separately.
The imaginary-unit factor is essential: after removing the shift to the support
midpoint, the wavelet is real and odd, so its transform is purely imaginary.

Writing $q=\omega W/4$, the envelope factor is $\sin^2(q)/q$, or
$q(\sin q/q)^2$. It is not simply a sinc-squared function. It vanishes at zero
frequency and decays with a $1/|\omega|$ envelope at high frequency, consistent
with the jumps in the wavelet.
<!-- /shared -->

## How to check the calculation

The [Haar generator](../src/signals/generators/wavelets.js) compares each coordinate with
[three boundaries](../src/signals/generators/haarParameters.js). To check the effect of
sampling, reduce the width to 3. The midpoint moves to 2.5. Two
integer positions lie on the positive side and only one lies on
the negative side. Their sum becomes 1 even though the continuous
integral remains zero.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=haar-wavelet) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:haar-wavelet). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
