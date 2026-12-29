# Morlet Wavelet

<!-- Generated from Chirplet article metadata -->

## Summary

Complex Gaussian-windowed sinusoid; the simplified Morlet form without a zero-mean correction

$$
A_0 \cdot e^{-\frac{(x-x_0)^2}{2\sigma^2}} \cdot e^{\mathrm{i} \omega_0(x-x_0)}
$$

## Parameters

- **Amplitude** ($A_0$) — Peak amplitude of the wavelet
- **Center** ($x_0$) — Position of wavelet center
- **Standard deviation** ($\sigma$) — Controls the width of the Gaussian envelope
- **Central frequency** ($\omega_0$) — Angular frequency in radians per coordinate unit; independent of envelope width

---

<!-- End generated reference -->

<!-- shared:example -->
## How can the magnitude shrink while the phase advances at a constant rate?

Take amplitude 1, center 0, width 2 and carrier frequency
$\pi/2$ radians per sample. The complex Morlet wavelet rotates
a point by a quarter turn at each step. Its distance from the
origin follows the Gaussian envelope.

| Position | Real | Imaginary |
| --- | --- | --- |
| -2 | -0.606531 | 0.000000 |
| -1 | 0.000000 | -0.882497 |
| 0 | 1.000000 | 0.000000 |
| 1 | 0.000000 | 0.882497 |
| 2 | -0.606531 | 0.000000 |

At position 0 the point lies on the positive real axis at 1.
At position 1 the point lies on the positive imaginary axis at
distance $e^{-1/8}$. At position 2 the point has turned halfway
around and its distance is $e^{-1/2}$. The negative positions give
the complex conjugates of the positive ones.
<!-- /shared -->

## Calculate the samples

The 16 samples run from -8 to 7. Array index 8 holds the value at $x=0$.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real, imag } = generate1D({
  type: 'morlet-wavelet', dimension: 16,
  params: { amplitude: 1, center: 0, width: 2, frequency: Math.PI / 2 }
})

console.table([-2, -1, 0, 1, 2].map(x => ({
  Position: x, 'Real': real[8 + x], 'Imaginary': imag[8 + x]
})))
```

<!-- shared:definition -->
## Formula

$$
\psi(x) = A_0 \cdot e^{-\frac{(x-x_0)^2}{2\sigma^2}} \cdot e^{\mathrm{i}\omega_0(x-x_0)}
$$

The real and imaginary parts are:

$$
\text{Re}[\psi(x)] = A_0 \cdot e^{-\frac{(x-x_0)^2}{2\sigma^2}} \cdot \cos[\omega_0(x-x_0)]
$$

$$
\text{Im}[\psi(x)] = A_0 \cdot e^{-\frac{(x-x_0)^2}{2\sigma^2}} \cdot \sin[\omega_0(x-x_0)]
$$
<!-- /shared -->

<!-- shared:energy -->
The continuous complex energy is

```math
\int |\psi(x)|^2\,dx=A_0^2|\sigma|\sqrt{\pi}.
```
<!-- /shared -->

<!-- shared:integral -->
## Simplified versus zero-mean Morlet

The generator uses the **simplified, uncorrected** Morlet form shown above.
Its continuous integral is

```math
\int_{-\infty}^{\infty}\psi(x)\,dx
=A_0|\sigma|\sqrt{2\pi}\,e^{-(\sigma\omega_0)^2/2}.
```

For nonzero amplitude this is not exactly zero, so it is not strictly admissible
as a continuous-wavelet mother function. A zero-mean version would replace the
carrier by $e^{\mathrm{i}\omega_0(x-x_0)}-e^{-(\sigma\omega_0)^2/2}$; **that
correction is not applied here**. The residual DC becomes small when
$|\sigma\omega_0|$ is large. This dimensionless product, rather than frequency
alone, also determines how small the negative-frequency tail is. The function
is never exactly analytic.
<!-- /shared -->

<!-- shared:fourier -->
## Fourier transform and uncertainty

With the continuous convention
$`\widehat\psi(\omega)=\int\psi(x)e^{-\mathrm{i}\omega x}\,dx`$,

```math
\widehat\psi(\omega)=A_0|\sigma|\sqrt{2\pi}\,
 e^{-\sigma^2(\omega-\omega_0)^2/2}\,e^{-\mathrm{i}\omega x_0}.
```

The last factor is the phase caused by translation. Moving the center changes
Fourier phase while leaving the continuous magnitude unchanged.

For nonzero amplitude, define $\Delta x$ and $\Delta\omega$ as standard
deviations of the **normalized squared magnitudes**, about their respective
centroids. For this continuous complex Gaussian atom,

```math
\Delta x=\frac{|\sigma|}{\sqrt{2}},\qquad
\Delta\omega=\frac{1}{\sqrt{2}|\sigma|},\qquad
\Delta x\,\Delta\omega=\frac12.
```

Thus the amplitude-envelope width $\sigma$ is not itself the energy spread
$\Delta x$. This is the Gaussian equality case of the
[Fourier uncertainty relation](https://www.dsprelated.com/freebooks/sasp/Uncertainty_Principle.html).
It does not assert the same equality for the real cosine component alone.
<!-- /shared -->

## How to check the calculation

The [Morlet generator](../src/signals/generators/wavelets.js) applies the [carrier frequency](../src/signals/generators/gaussianCarrierParameters.js)
to the original coordinate offset, independently of the Gaussian
width. Double the width to 4. The magnitude at 2 becomes $e^{-1/8}$
and the point remains on the negative real axis. This simplified
wavelet retains a small continuous DC component for these settings.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=morlet-wavelet) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:morlet-wavelet). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
