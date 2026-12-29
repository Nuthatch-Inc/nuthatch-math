# Gaussian Beam

<!-- Generated from Chirplet article metadata -->

## Summary

Complex field of a fundamental TEM00 laser beam at a chosen propagation distance, including waist expansion, wavefront curvature, and Gouy phase.

```math
E(x, y) = A_0\,\frac{W_0}{W(z)}\,
\exp\!\left[-\frac{r^2}{W(z)^2}\right]
\exp\!\left[\mathrm{i}\left(kz + \frac{k\,r^2}{2R(z)} - \zeta(z)\right)\right]
```

## Parameters

- **Waist** ($w_0$) — Beam waist radius in pixels: 1/e field amplitude, or 1/e² intensity, at the focus.
- **Wavelength** ($\lambda$) — Illumination wavelength in metres.
- **Propagation Distance** ($z$) — Signed distance from the waist in metres. Zero gives the waist field with a flat wavefront.
- **Pixel Pitch** ($\Delta x$) — Physical sample spacing in metres.
- **Amplitude** ($A_0$) — Signed field amplitude at the waist center.
- **Center X** ($x_0$) — Horizontal beam-axis position in pixels.
- **Center Y** ($y_0$) — Vertical beam-axis position in pixels.

---

<!-- End generated reference -->

<!-- shared:example -->
## What happens to the axial intensity one Rayleigh range from the waist?

Choose a beam with waist radius 4 pixels, pixel pitch 10 μm,
wavelength 500 nm and unit field amplitude at the waist center.
Follow the optical axis in either direction, measuring distance in
units of the Rayleigh range $z_R$.

| Ranges | Magnitude | Intensity |
| --- | --- | --- |
| -1 | 0.707107 | 0.500000 |
| 0 | 1.000000 | 1.000000 |
| 1 | 0.707107 | 0.500000 |
| 2 | 0.447214 | 0.200000 |

The physical waist radius is 40 μm. The Rayleigh range is
$z_R=\pi(40\times10^{-6})^2/(5\times10^{-7})$ m, about 10.05 mm.
At the beam axis the
relative intensity is $1/[1+(z/z_R)^2]$. The intensity halves at
one Rayleigh range because the beam area doubles. The table records
one central sample. It does not integrate power over the cropped grid.
<!-- /shared -->

## Run the example

The array starts at the top left. Indexing from zero puts the beam
axis at row 8, column 8.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const waist = 4
const pixelPitch = 1e-5
const wavelength = 5e-7
const range = Math.PI * (waist * pixelPitch) ** 2 / wavelength
console.table([-1, 0, 1, 2].map(Ranges => {
  const { real, imag } = generate2D({
    type: 'gaussian-beam', rows: 16, cols: 16,
    params: { waist, pixelPitch, wavelength, propagationDistance: Ranges * range }
  })
  const i = 8 * 16 + 8
  const Magnitude = Math.hypot(real[i], imag[i])
  return { Ranges, Magnitude, Intensity: Magnitude ** 2 }
}))
```

<!-- shared:definition -->
## Formula

Measure the waist radius $w_0$ and the transverse coordinates in
pixels. With pixel pitch $d=\Delta x$, the waist radius $W_0$ and the
distance $r$ from the beam axis in metres satisfy

```math
W_0=d\,w_0,\qquad r^2=d^2[(x-x_0)^2+(y-y_0)^2].
```

For wavelength $\lambda$ in the medium, let $k=2\pi/\lambda$ and
define the Rayleigh range $z_R=\pi W_0^2/\lambda$. The field is

```math
E(x, y) = A_0\,\frac{W_0}{W(z)}\,\exp\!\left[-\frac{r^2}{W(z)^2}\right]\exp\!\left[\mathrm{i}\left(kz + \frac{k\,r^2}{2R(z)} - \zeta(z)\right)\right]
```

with

```math
W(z) = W_0\sqrt{1 + \left(\tfrac{z}{z_R}\right)^2}, \quad \frac{1}{R(z)} = \frac{z}{z^2+z_R^2}, \quad \zeta(z) = \arctan\!\frac{z}{z_R}.
```

At $z=0$ both the curvature $1/R$ and the Gouy phase vanish.

The field also has the equivalent compact form

```math
E=\frac{A_0 e^{\mathrm{i} kz}}{1+\mathrm{i} s}\,
\exp\!\left[-\frac{\rho}{1+\mathrm{i} s}\right],\qquad
s=\frac{z}{z_R},\qquad
\rho=\frac{(x-x_0)^2+(y-y_0)^2}{w_0^2}.
```

The denominator supplies both spreading and the phase $-\zeta(z)$.
The last exponential supplies the envelope and the curvature phase,
which changes sign across the waist.
At the waist this reduces to the real field $A_0e^{-\rho}$.

This model uses the time dependence $e^{-\mathrm{i}\omega t}$, so a forward plane
wave has the spatial factor $e^{\mathrm{i} kz}$.
<!-- /shared -->

<!-- shared:properties -->
## Key Properties

- **Waist expansion.** At one Rayleigh range, $W(z)=\sqrt{2}W_0$ and the area inside this radius doubles.
- **Wavefront curvature.** The wavefront is flat at the waist. The curvature radius has minimum magnitude $2z_R$ at $z=\pm z_R$ and approaches $z$ far away. A flat waist wavefront does not mean the beam stops spreading.
- **Gouy phase.** The contribution is $-\zeta(z)$, changing from $+\pi/2$ to $-\pi/2$ across the focus relative to the carrier.
- **Amplitude scaling.** The $W_0/W(z)$ factor conserves total power as the beam spreads.

The model accepts positive waist, wavelength and pixel pitch, finite signed
distance and amplitude, and finite center coordinates. A negative amplitude
adds a uniform phase of $\pi$. Zero amplitude gives a zero field. Defaults are
32 pixels for the waist, 500 nm wavelength, 10 μm pixel pitch, zero distance,
unit amplitude and a center at $(0,0)$ in the selected coordinate system.

## Sampling and model limits

The waist is a radius at **1/e field amplitude** and **1/e² intensity**.
Intensity is proportional to $|E|^2$. Integrating over the physical area gives
$`\int_0^\infty |E|^2\,2\pi r\,dr=|A_0|^2\pi W_0^2/2`$. A finite sampled image only captures
the portion inside its boundaries. A narrow waist or rapidly changing phase
needs sufficiently fine samples. Enlarging the image alone does not resolve
undersampled phase. The paraxial model assumes small divergence
$\lambda/(\pi W_0)\ll1$ and does not include vector polarization effects.
<!-- /shared -->

<!-- shared:reference -->
## Reference

[RP Photonics Encyclopedia, “Gaussian Beams,” Rüdiger Paschotta](https://www.rp-photonics.com/gaussian_beams.html)
uses the same $e^{-\mathrm{i}\omega t}$ convention and explains the field,
beam radius, Rayleigh range and Gouy phase.
<!-- /shared -->

See the [Gaussian Beam implementation](../src/signals/generators2d/optics/opticsGenerators.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=gaussian-beam) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:gaussian-beam). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
