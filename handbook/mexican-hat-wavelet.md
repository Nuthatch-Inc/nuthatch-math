# Mexican Hat Wavelet

<!-- Generated from Chirplet article metadata -->

## Summary

Normalized negative second derivative of a Gaussian; a real, symmetric wavelet

$$
A_0 \cdot \frac{2}{\sqrt{3}\pi^{1/4}} \left(1 - \frac{(x-x_0)^2}{\sigma^2}\right) e^{-\frac{(x-x_0)^2}{2\sigma^2}}
$$

## Parameters

- **Amplitude** ($A_0$) — Amplitude scale; the central peak is approximately 0.867 times this value
- **Center** ($x_0$) — Position of wavelet center
- **Scale** ($\sigma$) — Controls the width of the wavelet

---

<!-- End generated reference -->

<!-- shared:example -->
## How far from the peak does the Mexican Hat cross zero?

Use amplitude 1, center 0 and scale 2. The wavelet multiplies
a Gaussian by $1-t^2$, with $t=x/2$, and a positive normalization
constant. The Gaussian stays positive, so the polynomial determines
the sign.

| Position | Value |
| --- | --- |
| -4 | -0.352139 |
| -2 | 0.000000 |
| -1 | 0.574059 |
| 0 | 0.867325 |
| 1 | 0.574059 |
| 2 | 0.000000 |
| 4 | -0.352139 |

At $x=\pm2$ the polynomial vanishes. Beyond those positions it
is negative. The center has height $2/(\sqrt{3}\pi^{1/4})$, about
0.8673. The multiplier 1 leaves the normalization of the mother
wavelet intact. Increasing the scale separates the zero crossings
without changing the central height.
<!-- /shared -->

## Calculate the samples

The 16 samples run from -8 to 7. Array index 8 holds the value at $x=0$.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'mexican-hat-wavelet', dimension: 16,
  params: { amplitude: 1, center: 0, width: 2 }
})

console.table([-4, -2, -1, 0, 1, 2, 4].map(x => ({
  Position: x, 'Value': real[8 + x]
})))
```

<!-- shared:definition -->
## Formula

$$
\psi(x) = A_0 \cdot \frac{2}{\sqrt{3}\pi^{1/4}} \left(1 - \frac{(x-x_0)^2}{\sigma^2}\right) e^{-\frac{(x-x_0)^2}{2\sigma^2}}
$$

Let $N=2/(\sqrt{3}\pi^{1/4})$ and $t=(x-x_0)/\sigma$. The mother wavelet
$N(1-t^2)e^{-t^2/2}$ has unit energy. Width stretches the horizontal coordinate
without rescaling amplitude, so the displayed wavelet has energy
$\int|\psi(x)|^2dx=A_0^2\sigma$ for positive width.

For positive amplitude, the peak is $A_0N$ at $x=x_0$. The troughs are
$-2A_0Ne^{-3/2}$ at $x=x_0\pm\sqrt{3}\sigma$. Negative amplitude reverses
the signs. The zero crossings are $x=x_0\pm\sigma$.
<!-- /shared -->

<!-- shared:properties -->
## Key Properties

The Mexican Hat wavelet (also called the **Ricker wavelet** in geophysics) is the **negative normalized second derivative of a Gaussian**:

$$
\psi_{\mathrm{mother}}(t) = -N\frac{d^2}{dt^2} \left( e^{-t^2/2} \right)
$$

Its distinctive **sombrero shape** gives it the "Mexican Hat" name—a central positive peak flanked by two negative lobes.

The wavelet is **real-valued and symmetric** about its center. When you
convolve it with a signal, peaks in the signal can produce a strong
response. Set **Center** to 0 and choose a nonzero **Amplitude**. With
these settings, the response to an ideal step changes sign at the edge.
In a sampled signal, the zero crossing may fall between samples. The way
you handle the ends of the signal can also affect the result.
<!-- /shared -->

<!-- shared:moments -->
## Wavelet Properties

- **Zero mean**: $`\int \psi(x) \, dx = 0`$ ✓
- **Admissibility**: Satisfies the wavelet admissibility condition
- **Vanishing moments**: Two vanishing moments (smooth polynomials up to degree 1 are invisible)
- **Rapid decay**: Infinite support, with most energy within $|x-x_0|\lt3\sigma$

## Applications

- **Edge detection** — the Laplacian-of-Gaussian (LoG) filter
- **Blob detection** — finding localized structures in images
- **Seismic analysis** — the "Ricker wavelet" is standard in geophysics
- **Multi-scale analysis** — detecting features at different scales
- **Denoising** — wavelet shrinkage with symmetric wavelets
<!-- /shared -->

<!-- shared:fourier -->
## Fourier Transform

Using $\hat{\psi}(\omega)=\int\psi(x)e^{-\mathrm{i}\omega x}dx$ and positive width:

$$
\hat{\psi}(\omega) = A_0N\sqrt{2\pi}\sigma^3\omega^2e^{-\sigma^2\omega^2/2}e^{-\mathrm{i}\omega x_0}
$$

For nonzero amplitude the transform magnitude peaks at $\omega = \pm\sqrt{2}/\sigma$, defining the wavelet's characteristic frequency.
<!-- /shared -->

## How to check the calculation

The [Mexican Hat generator](../src/signals/generators/wavelets.js) uses the
[scaled exponential calculation](../src/signals/generators/scaledArithmetic.js).
Divide the value at 4 by the value at 0. The normalization cancels,
leaving $-3e^{-2}$. The actual trough on the right is at
$2\sqrt{3}$, between positions 3 and 4. A sample on the integer
grid need not be the continuous minimum.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=mexican-hat-wavelet) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:mexican-hat-wavelet). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
