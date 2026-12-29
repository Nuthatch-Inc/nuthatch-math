# Gaussian Derivative Wavelet

<!-- Generated from Chirplet article metadata -->

## Summary

Derivatives of the Gaussian function; fundamental for edge detection and multi-scale analysis in imaging

$$
A_0 \cdot C_n \cdot (-1)^n \cdot H_n(t) \cdot e^{-t^2}
$$

## Parameters

- **Amplitude** ($A_0$) — Multiplier of the normalized wavelet; it is not generally the peak height
- **Center** ($x_0$) — Position of wavelet center
- **Scale** ($\sigma$) — Nonzero dilation scale. Stretching changes width without rescaling the height; the envelope standard deviation is |σ|/√2.
- **Order** ($n$) — Integer derivative order from 1 through 8. At fixed scale, higher orders emphasize higher frequencies.

---

<!-- End generated reference -->

<!-- shared:example -->
## Why does the first derivative change sign at the center?

Take order 1, amplitude 1, center 0 and scale 2. The natural
coordinate is $t=x/2$. A Gaussian rises on the left, reaches a
horizontal tangent at 0 and falls on the right. Its derivative
records these slopes.

| Position | Value |
| --- | --- |
| -4 | 0.065441 |
| -2 | 0.657212 |
| -1 | 0.695659 |
| 0 | 0.000000 |
| 1 | -0.695659 |
| 2 | -0.657212 |
| 4 | -0.065441 |

Differentiating $e^{-t^2}$ gives $-2t e^{-t^2}$. At $x=2$
the natural coordinate is 1, so the normalized derivative equals
$-2(2/\pi)^{1/4}/e$. At $x=-2$ the exponential factor is unchanged
but the sign reverses. Each symmetric pair in the table sums to zero.
<!-- /shared -->

## Calculate the samples

The 16 samples run from -8 to 7. Array index 8 holds the value at $x=0$.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'gaussian-derivative-wavelet', dimension: 16,
  params: { amplitude: 1, center: 0, width: 2, order: 1 }
})

console.table([-4, -2, -1, 0, 1, 2, 4].map(x => ({
  Position: x, 'Value': real[8 + x]
})))
```

<!-- shared:definition -->
## Formula

Let $t=(x-x_0)/\sigma$. The generated signal is

$$
\psi_n(x)=A_0 C_n\left.\frac{d^n}{dt^n}e^{-t^2}\right|_{t=(x-x_0)/\sigma}
=A_0 C_n(-1)^nH_n(t)e^{-t^2},
\qquad C_n=\frac{(2/\pi)^{1/4}}{\sqrt{(2n-1)!!}}.
$$

$H_n$ is the physicists' Hermite polynomial, and
$(2n-1)!!=1\cdot3\cdot5\cdots(2n-1)$. The short expression
$`\operatorname{gaus}_n(t)`$ denotes this normalized derivative with $A_0=1$.
This is the integer-order Gaussian derivative family described in the
[PyWavelets reference](https://pywavelets.readthedocs.io/en/latest/ref/cwt.html#gaussian-derivative-wavelets).
<!-- /shared -->

<!-- shared:normalization -->
### Normalization and scale

The normalization follows from

$$
\int_{-\infty}^{\infty}\left|\frac{d^n}{dt^n}e^{-t^2}\right|^2dt
=\sqrt{\frac{\pi}{2}}(2n-1)!!.
$$

Thus the mother wavelet has unit energy, while the displayed signal has

$$
\int_{-\infty}^{\infty}|\psi_n(x)|^2dx=A_0^2|\sigma|.
$$

**Amplitude is a multiplier, not the peak height.** Changing scale stretches
the shape while preserving its height. To keep unit energy after stretching,
choose $A_0=1/\sqrt{|\sigma|}$.

The derivative in the definition is with respect to **t**, not x. In particular,

$$
\psi_n(x)=A_0 C_n\sigma^n\frac{d^n}{dx^n}
\exp\left[-\left(\frac{x-x_0}{\sigma}\right)^2\right].
$$

This distinction matters when comparing the signal with a derivative operator:
an ordinary x derivative includes the chain-rule factor $\sigma^{-n}$.
The Gaussian envelope has standard deviation $|\sigma|/\sqrt{2}$; this scale
is not the same as the width of every other Gaussian-based generator.
<!-- /shared -->

<!-- shared:moments -->
## Shape, symmetry and moments

| Order | Hermite polynomial | Symmetry about the center |
| --- | --- | --- |
| 1 | $H_1(t)=2t$ | Odd |
| 2 | $H_2(t)=4t^2-2$ | Even |
| 3 | $H_3(t)=8t^3-12t$ | Odd |
| 4 | $H_4(t)=16t^4-48t^2+12$ | Even |

Higher orders follow $H_{n+1}(t)=2tH_n(t)-2nH_{n-1}(t)$.
Odd orders have a zero at the center. For nonzero amplitude, even orders
have a nonzero central extremum. The factor $(-1)^n$ fixes the derivative's sign.
For example,
$`\operatorname{gaus}_1(t)=-2C_1t e^{-t^2}`$ and
$`\operatorname{gaus}_2(t)=C_2(4t^2-2)e^{-t^2}`$.

Order n has **n vanishing moments**:

```math
\int_{-\infty}^{\infty}x^k\psi_n(x)\,dx=0,\qquad k=0,1,\ldots,n-1.
```

Every supported order therefore has zero mean. Convolution with these wavelets
suppresses polynomial trends of degree below n on the continuous whole line.
Finite signals and boundaries need separate treatment.
<!-- /shared -->

<!-- shared:fourier -->
## Fourier transform

Using $`\widehat{f}(\nu)=\int f(x)e^{-\mathrm{i}2\pi\nu x}\,dx`$, the complete
translated and scaled transform is

```math
\widehat{\psi}_n(\nu)=A_0C_n|\sigma|\sqrt{\pi}
(\mathrm{i}2\pi\nu\sigma)^n
 e^{-(\pi\nu\sigma)^2}e^{-\mathrm{i}2\pi\nu x_0}.
```

The power of frequency suppresses DC and emphasizes a band of frequencies;
the Gaussian factor suppresses the far high-frequency tail. For nonzero amplitude,
the two magnitude peaks lie at
$|\nu|=\sqrt{2n}/(2\pi|\sigma|)$. Increasing scale moves them toward lower
frequencies, while increasing order moves them toward higher frequencies.
These are continuous frequencies in cycles per unit of x, not FFT-bin indices.
<!-- /shared -->

<!-- shared:comparison -->
## Comparison with Mexican Hat

With unit amplitude and natural coordinate t,

```math
\operatorname{mexh}(t)=\frac{2}{\sqrt{3}\pi^{1/4}}(1-t^2)e^{-t^2/2}
=-2^{-1/4}\operatorname{gaus}_2(t/\sqrt{2}).
```

Both mother wavelets have unit energy. The Mexican Hat has a positive central
peak and a wider envelope; gaus2 has a negative central peak.
<!-- /shared -->

## How to check the calculation

The [derivative generator](../src/signals/generators/wavelets.js) evaluates a Hermite polynomial
and a [normalization coefficient](../src/signals/generators/gaussianDerivativeConstants.js).
For a separate check, estimate the slope of $e^{-t^2}$ at $t=1$
by taking its value at 1.001 minus its value at 0.999
and dividing the change by 0.002. Multiply by $(2/\pi)^{1/4}$ to
approximate the row at $x=2$. Differentiating with respect to $x$
instead would introduce another factor of $1/2$.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=gaussian-derivative-wavelet) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:gaussian-derivative-wavelet). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
