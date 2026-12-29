# 2D Gabor Function

<!-- Generated from Chirplet article metadata -->

## Summary

Gaussian-windowed complex sinusoid. The carrier propagates along a rotatable axis with controllable wavelength.

```math
g(x,y) = A_0 \, e^{-\pi\left(\frac{x'^2}{\sigma_x^2} + \frac{y'^2}{\sigma_y^2}\right)} \cdot e^{+2\pi \mathrm{i} \, x'/\lambda + \mathrm{i}\phi_0}
```

## Parameters

- **Amplitude** ($A_0$) — Signed multiplier; the peak envelope magnitude is |A₀|
- **Center X** ($x_0$) — Horizontal center of the Gaussian envelope
- **Center Y** ($y_0$) — Vertical center of the Gaussian envelope
- **Sigma X** ($\sigma_x$) — Positive π-normalized envelope scale along x′ (pixels), not a standard deviation
- **Sigma Y** ($\sigma_y$) — Positive π-normalized envelope scale along y′ (pixels), not a standard deviation
- **Wavelength** ($\lambda$) — Positive carrier wavelength in pixels (spatial frequency ρ = 1/λ)
- **Rotation** ($\theta$) — Orientation of the Gaussian axes and carrier direction (radians)
- **Phase** ($\phi_0$) — Carrier phase offset (radians)

## Properties

- Gaussian envelope using the π-normalized convention
- Carrier propagates along the rotated x'-axis with wavelength $\lambda$
- Complex-valued with oscillating real and imaginary parts
- Fourier transform: Gaussian centered at frequency $1/\lambda$ along direction $\theta$

---

<!-- End generated reference -->

<!-- shared:example -->
## What changes along the carrier and across it?

Set the wavelength and both Gaussian envelope scales to 4 pixels.
Use a unit field at the origin, zero starting phase and a horizontal
carrier. Compare samples on the horizontal and vertical axes at
equal distances from the center.

| x | y | Real | Imaginary |
| --- | --- | --- | --- |
| 0 | 0 | 1.000000 | 0.000000 |
| 1 | 0 | 0.000000 | 0.821725 |
| 0 | 1 | 0.821725 | 0.000000 |
| 2 | 0 | -0.455938 | 0.000000 |
| 0 | 2 | 0.455938 | 0.000000 |

The envelope on either axis is $e^{-\pi r^2/16}$ at distance $r$.
One step right advances the carrier by a quarter turn, and two steps
right reverse its sign. Moving straight up leaves the carrier phase
at zero. These scales give an envelope standard deviation of
$4/\sqrt{2\pi}$ pixels. Cropping the tails changes the spectrum.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real, imag } = generate2D({
  type: 'gabor2d', rows: 16, cols: 16,
  params: { sigmaX: 4, sigmaY: 4, wavelength: 4 }
})
const points = [[0, 0], [1, 0], [0, 1], [2, 0], [0, 2]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Real: real[i], Imaginary: imag[i] }
}))
```

<!-- shared:definition -->
## Definition

The **2D Gabor function** is a Gaussian envelope modulated by a complex sinusoidal carrier.

```math
g(x,y) = A_0 \exp\!\left[-\pi\!\left(\frac{x'^2}{\sigma_x^2} + \frac{y'^2}{\sigma_y^2}\right)\right] \cdot \exp\!\left[\frac{2\pi \mathrm{i} \, x'}{\lambda} + \mathrm{i}\phi_0\right]
```

where the rotated coordinates are

$$
x' = (x - x_0)\cos\theta + (y - y_0)\sin\theta, \quad y' = -(x - x_0)\sin\theta + (y - y_0)\cos\theta
$$

The rotation $\theta$ simultaneously orients both the Gaussian envelope and the carrier direction. The carrier is a 1D complex sinusoid propagating along $x'$ with wavelength $\lambda$ pixels.

## Real and Imaginary Parts

With $\rho = 1/\lambda$ and $`\mathrm{ENV}(x',y') = \exp\!\left[-\pi\!\left(\frac{x'^2}{\sigma_x^2} + \frac{y'^2}{\sigma_y^2}\right)\right]`$, the components are

```math
\Re\{g\} = A_0 \cdot \mathrm{ENV}(x',y') \cdot \cos(2\pi\rho \, x' + \phi_0)
```

```math
\Im\{g\} = A_0 \cdot \mathrm{ENV}(x',y') \cdot \sin(2\pi\rho \, x' + \phi_0)
```

## Structure

In the rotated frame, the Gabor is separable along $y'$.

```math
g = \underbrace{A_0 \, e^{-\pi x'^2/\sigma_x^2} \cdot e^{\mathrm{i}(2\pi x'/\lambda + \phi_0)}}_{\text{1D Gabor in } x'} \;\cdot\; \underbrace{e^{-\pi y'^2/\sigma_y^2}}_{\text{Gaussian in } y'}
```

The first factor is a 1D Gabor function (Gaussian × complex exponential). The second factor controls the spatial extent perpendicular to the carrier. The uncorrected Gabor generally has a nonzero integral. A wavelet with zero mean needs an additional correction.
<!-- /shared -->

<!-- shared:spectrum -->
## Fourier Transform

Use the continuous Fourier transform with kernel
$e^{-2\pi\mathrm{i}(\xi x+\eta y)}$ and frequencies in cycles per pixel. Define
$\xi'=\xi\cos\theta+\eta\sin\theta$ and
$\eta'=-\xi\sin\theta+\eta\cos\theta$. Then

```math
\mathcal{F}\{g\}(\xi,\eta)=A_0\sigma_x\sigma_y\,
 e^{\mathrm{i}\phi_0-2\pi\mathrm{i}(\xi x_0+\eta y_0)}
 \exp\!\left[-\pi\left(\sigma_x^2\left(\xi'-\frac{1}{\lambda}\right)^2+
 \sigma_y^2\eta'^2\right)\right].
```

The spectral magnitude is a Gaussian centered at
$(\xi,\eta)=(\cos\theta/\lambda,\sin\theta/\lambda)$.
A wider envelope produces a narrower frequency peak. Translating the signal
changes spectral phase through the factor containing $x_0,y_0$ while preserving
the continuous spectral magnitude.
<!-- /shared -->

<!-- shared:uncertainty -->
## Uncertainty Principle

For the **continuous, untruncated** Gabor with nonzero amplitude, define spreads
as standard deviations of the normalized energy densities $|g|^2$ and
$`|\mathcal{F}\{g\}|^2`$. Along the local carrier axis,

```math
\Delta x'=\frac{\sigma_x}{2\sqrt{\pi}},\qquad
\Delta\xi'=\frac{1}{2\sqrt{\pi}\sigma_x},\qquad
\Delta x'\,\Delta\xi'=\frac{1}{4\pi}.
```

The perpendicular axis has the same relationship with $\sigma_y$.
The Gaussian attains the minimum space–frequency uncertainty product under
these definitions. This equality does not assert that a cropped, sampled
image or a variance computed from wrapped FFT bins has the same product.
<!-- /shared -->

See the [2D Gabor Function implementation](../src/signals/generators2d/complex.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=gabor2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:gabor2d). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
