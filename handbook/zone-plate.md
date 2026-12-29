# Fresnel Zone Plate

<!-- Generated from Chirplet article metadata -->

## Summary

Diffractive optic of concentric rings that focuses light by Fresnel diffraction. Either a smooth sinusoidal or a binary (Soret) transmittance.

```math
t(r) = \tfrac{1}{2}\left[1 + \cos\!\left(\frac{\pi r^2}{\lambda f}\right)\right]
```

## Parameters

- **Wavelength** ($\lambda$) — Design wavelength in metres.
- **Focal Length** ($f$) — Nonzero signed design focal length in metres; this real cosine pattern is unchanged by its sign.
- **Pixel Pitch** ($\Delta x$) — Physical sample spacing in metres.
- **Binary Threshold** ($\tau$) — Off for a sinusoidal plate; a threshold from 0 to 1 gives a binary mask, with equality passing.
- **Center X** ($x_0$) — Horizontal center position.
- **Center Y** ($y_0$) — Vertical center position.

---

<!-- End generated reference -->

<!-- shared:example -->
## How does a threshold turn a smooth zone plate into alternating rings?

Use wavelength 500 nm, focal length 3.2 mm and pixel pitch 10 μm.
Compare the smooth amplitude transmittance along the center row with
a binary mask that passes values at or above 0.5.

| x | Smooth | Binary |
| --- | --- | --- |
| 0 | 1.000000 | 1 |
| 2 | 0.853553 | 1 |
| 3 | 0.402455 | 0 |
| 4 | 0.000000 | 0 |
| 5 | 0.597545 | 1 |

Here the cosine argument is $\pi x^2/16$. The first two threshold
crossings lie at $\sqrt{8}$ and $\sqrt{24}$ pixels. The samples at
3 and 4 fall in the opaque band. The next sample passes again, even
though the smooth transmittance there remains well below 1. Narrow
outer bands can fall between samples entirely.
<!-- /shared -->

## Run the example

The central sample is at row 8, column 8. Passing a null threshold
requests the smooth profile.

```js
import { generate2D } from '@nuthatch/math/generate2d'

function plate(binaryThreshold) {
  return generate2D({
    type: 'zone-plate', rows: 16, cols: 16,
    params: { wavelength: 5e-7, focalLength: 0.0032, pixelPitch: 1e-5, binaryThreshold }
  }).real
}

const smooth = plate(null)
const binary = plate(0.5)
console.table([0, 2, 3, 4, 5].map(x => {
  const i = 8 * 16 + 8 + x
  return { x, Smooth: smooth[i], Binary: binary[i] }
}))
```

<!-- shared:definition -->
## Formula and coordinates

$$
t(r)=\frac12\left[1+\cos\left(\frac{\pi r^2}{\lambda f}\right)\right],
\qquad
r^2=(\Delta x)^2\left[(x-x_0)^2+(y-y_0)^2\right].
$$

The sample coordinates $x,y$ and center $x_0,y_0$ are in pixels. Pixel
Pitch $\Delta x$ converts them to metres. Wavelength and Pixel Pitch must be
positive and finite. Focal length must be finite and nonzero. Centers must be
finite. Defaults are $`\lambda=0.5\,\mu\mathrm{m}`$, $`f=0.1\,\mathrm{m}`$ and
$`\Delta x=10\,\mu\mathrm{m}`$. The pattern peaks at one at its center and stays
between zero and one.

The cosine is even, so changing $f$ to $-f$ leaves this amplitude plate
unchanged. This is different from a complex thin-lens phase factor, whose
phase changes sign.

## Binary threshold and ring boundaries

Omitting the threshold gives the smooth formula. When a threshold
$\tau\in[0,1]$ is enabled,

```math
t_\mathrm{binary}(r)=
\begin{cases}1 & t(r)\geq\tau,\\0 & t(r)\lt\tau.\end{cases}
```

At the usual $\tau=1/2$, transitions occur where the cosine is zero.

$$
r_n=\sqrt{(n+1/2)\lambda|f|},\qquad n=0,1,2,\ldots
$$

The first central disk has area $\pi\lambda|f|/2$. Each subsequent ring
between consecutive boundaries has area $\pi\lambda|f|$. These boundaries
are shifted by half a zone relative to the frequently quoted
$\sqrt{n\lambda f}$ Fresnel-zone formula. That formula describes a different
choice of zone origin. The conventional optical construction is described
in the [X-Ray Data Booklet, §4.4](https://xdb.lbl.gov/Section4/Sec_4-4.html).

For a general threshold, the boundary condition is
$\cos[\pi r^2/(\lambda f)]=2\tau-1$. Transparent and opaque ring areas then
need not be equal. A threshold of zero passes every sample. At one, only
samples whose computed phase lands on a maximum pass. The generator checks
the phase before rounding the smooth transmittance for display. A value
that displays as 1 can therefore fall below a threshold of 1.
<!-- /shared -->

<!-- shared:model -->
## What the optical model represents

This is a **paraxial, thin-element** quadratic-phase model. It does not include
material absorption, thickness effects, vector diffraction or a nonparaxial
path-length correction. The smooth pattern decomposes as

$$
t(r)=\frac12+\frac14e^{\mathrm{i}\pi r^2/(\lambda f)}
              +\frac14e^{-\mathrm{i}\pi r^2/(\lambda f)}.
$$

The constant term gives an undiffracted component. The other two terms
have opposite signs in their phase. In the paraxial model, one acts like
a converging lens and the other like a diverging lens. Only part of the
light therefore contributes to the main focus.

A binary plate with the threshold set halfway between the minimum and
maximum adds odd harmonics of the quadratic phase. These produce
additional focal distances such as $f/3$ and $f/5$ in the paraxial
model. Changing the threshold changes the harmonics.

The grid crops the pattern to the
signal rectangle. Multiply by a circular aperture to bound the plate before
propagation. Focus size and efficiency then depend on that aperture and on
sampling. The zone spacing decreases outward. Sufficiently fine rings alias
on a finite pixel grid. For the smooth carrier, local frequency magnitude in
cycles per pixel is $r\Delta x/(\lambda|f|)$. Keeping it below one-half is a
conservative local sampling check. More precisely, each Cartesian frequency
component must fit its axis’s Nyquist interval. A binary edge also contains higher harmonics.
<!-- /shared -->

See the [Fresnel Zone Plate implementation](../src/signals/generators2d/optics/opticsGenerators.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=zone-plate) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:zone-plate). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
