# Gabor Wavelet

<!-- Generated from Chirplet article metadata -->

## Summary

Real Gaussian-windowed cosine with independent envelope width, carrier frequency and phase

$$
A_0 \cdot e^{-\frac{(x-x_0)^2}{2\sigma^2}} \cdot \cos[\omega_0(x-x_0) + \phi_0]
$$

## Parameters

- **Amplitude** ($A_0$) — Signed envelope scale; the sampled cosine need not attain this bound
- **Center** ($x_0$) — Position of wavelet center
- **Standard deviation** ($\sigma$) — Controls the width of the Gaussian envelope
- **Central frequency** ($\omega_0$) — Angular frequency in radians per coordinate unit; independent of envelope width
- **Initial phase** ($\phi_0$) — The formula uses radians. The phase control accepts degrees or multiples of π radians.

---

<!-- End generated reference -->

<!-- shared:example -->
## How can the center of a Gaussian envelope coincide with a zero?

Set amplitude 1, center 0, Gaussian width 2 and carrier frequency
$\pi/2$ radians per sample. Compare the cosine carrier at phase
zero with a carrier shifted by $-\pi/2$ radians. The latter is a
sine. Both have the same Gaussian envelope.

| Position | Cosine carrier | Sine carrier |
| --- | --- | --- |
| -2 | -0.606531 | 0.000000 |
| -1 | 0.000000 | -0.882497 |
| 0 | 1.000000 | 0.000000 |
| 1 | 0.000000 | 0.882497 |
| 2 | -0.606531 | 0.000000 |

At position 0 the envelope reaches 1. The cosine has value 1
there while the sine vanishes. At position 1 the sine reaches its
maximum but the envelope has fallen to $e^{-1/8}\approx0.8825$.
That product gives the height in the last column.
<!-- /shared -->

## Calculate the samples

Index 8 holds position 0. Both `phase` and the angle advanced per sample, `frequency`, use radians.

```js
import { generate1D } from '@nuthatch/math/generate1d'

function gabor(phase) {
  return generate1D({
    type: 'gabor-wavelet', dimension: 16,
    params: { amplitude: 1, center: 0, width: 2, frequency: Math.PI / 2, phase }
  }).real
}

const cosine = gabor(0)
const sine = gabor(-Math.PI / 2)
console.table([-2, -1, 0, 1, 2].map(x => ({
  Position: x, 'Cosine carrier': cosine[8 + x], 'Sine carrier': sine[8 + x]
})))
```

<!-- shared:definition -->
## Formula

$$
g(x) = A_0 \cdot e^{-\frac{(x-x_0)^2}{2\sigma^2}} \cdot \cos[\omega_0(x-x_0) + \phi_0]
$$
<!-- /shared -->

<!-- shared:carrier -->
Width $\sigma$ controls the Gaussian amplitude envelope, while $\omega_0$ is
the carrier frequency in radians per coordinate unit. Changing one does not
rescale the other. Center translates both the envelope and the carrier; phase
changes the carrier inside that envelope. At the center,
$g(x_0)=A_0\cos\phi_0$, so $A_0$ is an envelope scale rather than a promise that
the signal attains that value. Width changes do not normalize the energy.

Let $\psi(x)$ denote the uncorrected complex Morlet signal with
the same amplitude, center, width and carrier frequency. At phase zero,
the Gabor signal is the real part of $\psi(x)$. Changing the phase rotates
the complex signal before we take its real part.

$$
g(x)=\operatorname{Re}\left[e^{\mathrm{i}\phi_0}\psi(x)\right].
$$

For example, a phase of $-\pi/2$ selects the imaginary part of $\psi(x)$,
which contains the sine component.
<!-- /shared -->

<!-- shared:energy -->
The continuous energy depends on phase when the two spectral components overlap:

```math
\int g(x)^2\,dx=\frac{A_0^2|\sigma|\sqrt{\pi}}{2}
\left[1+e^{-(\sigma\omega_0)^2}\cos(2\phi_0)\right].
```

At zero frequency the signal reduces to the Gaussian envelope multiplied by
$\cos\phi_0$. At zero amplitude the entire signal is zero.
<!-- /shared -->

<!-- shared:fourier -->
## Fourier transform

Using $`\widehat g(\omega)=\int g(x)e^{-\mathrm{i}\omega x}\,dx`$,

```math
\widehat g(\omega)=A_0|\sigma|\sqrt{\frac{\pi}{2}}\,
 e^{-\mathrm{i}\omega x_0}
 \left[
 e^{\mathrm{i}\phi_0}e^{-\sigma^2(\omega-\omega_0)^2/2}
 +e^{-\mathrm{i}\phi_0}e^{-\sigma^2(\omega+\omega_0)^2/2}
 \right].
```

There are two Gaussian **components** centered at $\pm\omega_0$; when they
overlap, the combined spectrum need not have two separate peaks there. Phase
controls their interference. Translation adds the common phase factor
$e^{-\mathrm{i}\omega x_0}$; it leaves the continuous magnitude unchanged.

The integral (the transform at zero) is

```math
\int g(x)\,dx=A_0|\sigma|\sqrt{2\pi}\,
 e^{-(\sigma\omega_0)^2/2}\cos\phi_0.
```

It is not generally zero. Despite the historical name “Gabor wavelet,” this
generator is a Gaussian-windowed real sinusoid, not an automatically normalized,
zero-mean continuous-wavelet mother function.
<!-- /shared -->

<!-- shared:localization -->
## Time-frequency localization

A **complex exponential** times a Gaussian attains
$`\Delta x\,\Delta\omega=1/2`$, when the spreads are standard deviations of
normalized **squared magnitudes** about their centroids. The real cosine here
combines positive and negative frequency components and **does not generally
attain that minimum**. Its total spectral spread includes the separation between
those components; the width of one lobe is a different measurement.
See the [uncertainty relation](https://www.dsprelated.com/freebooks/sasp/Uncertainty_Principle.html)
and the Morlet topic for the complex Gaussian equality case.

Gabor atoms are useful for localized oscillations, texture analysis and filters.
For a Gaussian-window STFT, use a Gaussian window $h$, rather than confusing
that window with an already modulated cosine atom:

```math
S(\tau,\omega)=\int f(x)\,\overline{h(x-\tau)}\,
 e^{-\mathrm{i}\omega x}\,dx.
```

For real Gaussian $h$ the conjugate makes no numerical difference. Choosing the
cosine-modulated generator as $h$ instead produces a different windowed analysis.
<!-- /shared -->

## How to check the calculation

The [Gabor generator](../src/signals/generators/wavelets.js) applies the phase to the cosine
inside the envelope. Check the sum of squares in each row against
$e^{-x^2/4}$. The carrier here completes one cycle in four samples.
With unit spacing, frequencies above $\pi$ radians per sample fold
back into the sampled band.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=gabor-wavelet) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:gabor-wavelet). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
