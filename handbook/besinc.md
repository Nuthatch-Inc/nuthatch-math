# Besinc

<!-- Generated from Chirplet article metadata -->

## Summary

The besinc function describes a cross section of the diffraction field of a uniformly illuminated circular aperture. Its normalized form $2J_1(\pi x)/(\pi x)$ has a peak value of 1. Squaring its magnitude gives the intensity profile of the Airy pattern.

$$
A_0 \cdot \mathrm{SOMB}\left[\frac{x - x_0}{b_0}\right]
$$

## Parameters

- **Form** — The normalized form includes π in the argument of the Bessel function. The unnormalized form omits π. Both give the same value at the center. Chirplet remembers this choice for new functions in the sinc family.
- **Amplitude** ($A_0$) — The value at the center. A negative amplitude inverts the curve.
- **Center** ($x_0$) — The position of the center of the main lobe.
- **Width** ($b_0$) — The horizontal scale of the curve. Doubling the width doubles the distance from the center to each zero.

## Properties

- Peak value at center: $\mathrm{SOMB}[0] = 1$ (normalized with factor of 2)
- Even function when centered at origin: symmetric decay
- Infinite support; amplitude decays as $|x|^{-3/2}$ (faster than sinc)
- Normalized form: first zeros at $x \approx x_0 \pm 1.21967|b_0|$
- Zero spacing: Non-uniform, similar to Bessel $J_1$ behavior
- Radial profile of the 2D circular-aperture transform, after dividing by aperture area
- Unit peak does not imply unit area or unit 2D volume

---

<!-- End generated reference -->

<!-- shared:overview -->
The field changes sign between the central lobe and the first sidelobe.
At the radius where it crosses zero, the intensity also falls to zero.
That radius marks the first dark ring. Even if no sample falls on the
ring, two neighboring field values with opposite signs tell you where
to look.
<!-- /shared -->

<!-- shared:example -->
## Where is the first dark ring?

Use 128 samples centered at zero, amplitude 1 and width 4. The two forms
of Besinc use different scales for the argument of the Bessel function.
Both start at 1. Look for the first pair of samples with opposite signs.

The upper graph shows the field at positions $x$ from 0 to 20.
Each lower graph enlarges one interval around a zero.

![The normalized field crosses zero between samples 4 and 5. The unnormalized field crosses between 15 and 16. Dots mark the samples on either side of each crossing.](figures/besinc-zeros.svg)

| x | Normalized | Unnormalized |
| --- | --- | --- |
| 0 | 1.000000 | 1.000000 |
| 4 | 0.181192 | 0.880101 |
| 5 | -0.019279 | 0.816997 |
| 15 | -0.039497 | 0.017722 |
| 16 | -0.024594 | -0.033022 |

In the normalized form, the first positive zero is near $x=4.879$.
In the unnormalized form, it is near $x=15.327$. These are zeros of
the continuous curves. Neither falls exactly on a sample.
<!-- /shared -->

## Run the comparison

The sample at coordinate $x$ occupies array position $64+x$. Read the
real part so that the sign of each sidelobe is visible.

```js
import { generate1D } from '@nuthatch/math/generate1d'

function field(convention) {
  return generate1D({
    type: 'besinc', dimension: 128, zeroCentered: true,
    params: { width: 4, amplitude: 1, center: 0, convention }
  }).real
}

const a = field('normalized')
const b = field('unnormalized')
console.table([0, 4, 5, 15, 16].map(x => ({
  x, Normalized: a[64 + x], Unnormalized: b[64 + x]
})))
```

<!-- shared:definition -->
## Choosing a form

Let $u=(x-x_0)/b_0$ and let $J_1$ be the Bessel function of the first
kind of order one. The normalized form includes $\pi$ in its argument.
Omitting $\pi$ stretches the curve horizontally by a factor of $\pi$.

| Form | Unit-amplitude profile | First positive zero in $u$ |
| --- | --- | --- |
| Normalized | $2J_1(\pi u)/(\pi u)$ | 1.21966989… |
| Unnormalized | $2J_1(u)/u$ | 3.83170597… |

Both forms retain the factor of 2. Some sources use the name *jinc* for
$J_1(u)/u$, which has limiting value $1/2$ at the origin. Check the factor
of 2 and the scale of the argument before comparing two implementations.

## Standard Form

The normalized radial profile is also called SOMB. Its value at zero is
defined by continuity.

$$
\mathrm{SOMB}[x]=\frac{2J_1(\pi x)}{\pi x},
\qquad \mathrm{SOMB}[0]=1.
$$

Near zero the series for $2J_1(z)/z$ starts with
$1-z^2/8+z^4/192$. Evaluating this series at zero avoids dividing by zero.

## General Parameterized Form

For amplitude $A_0$, center $x_0$ and nonzero width $b_0$, write

$$
f(x)=A_0\frac{2J_1(\kappa u)}{\kappa u},\qquad
u=\frac{x-x_0}{b_0}.
$$

Use $\kappa=\pi$ for the normalized form and $\kappa=1$ for the
unnormalized form. In either case $f(x_0)=A_0$. The three numerical
parameters must be finite. Either sign of the width gives the same
profile because the function of $u$ is even.

## Key Properties

For nonzero amplitude the profile has infinite support. Its sidelobe
envelope decays in proportion to $|x|^{-3/2}$ at large distances, faster
than the $|x|^{-1}$ envelope of sinc. The first two positive zeros of
the standard normalized profile occur near 1.220 and 2.233. The spacing
between successive zeros approaches 1.
<!-- /shared -->

<!-- shared:spectrum -->
## Fourier Transform

The continuous **one-dimensional** transform uses the kernel
$e^{-2\pi\mathrm{i}\xi x}$. For $|\xi|\leq\kappa/(2\pi |b_0|)$ it is

```math
\widehat f(\xi)=\frac{4A_0|b_0|}{\kappa}
\sqrt{1-\left(\frac{2\pi b_0\xi}{\kappa}\right)^2}
\,e^{-2\pi\mathrm{i}\xi x_0}.
```

Outside that interval the transform is zero. The magnitude has a scaled
semicircular profile. This follows from [Poisson’s integral for the Bessel
function](https://dlmf.nist.gov/10.9.E4) by expressing the integration
variable in frequency units. The signed area of the original profile is
$\widehat f(0)=4A_0|b_0|/\kappa$. Unit peak height alone does not give
unit area.

Compare this result with the **two-dimensional** Fourier transform of
a disk of diameter $D$ and height 1. At radial frequency $\rho$ in cycles
per unit distance, the transform of a centered disk is

```math
\mathcal{F}_{2D}\{\mathrm{CYL}[r/D]\}
=\frac{\pi D^2}{4}\,\mathrm{SOMB}[D\rho].
```

At zero frequency the transform equals the area of the disk. Dividing
by this area gives the unit-peak field in the first example.
<!-- /shared -->

<!-- shared:applications -->
## Applications

For light of wavelength $\lambda$ passing through a uniform circular
aperture, the first dark ring occurs at
$\sin\theta\approx1.22\lambda/D$ in the far field. At small angles,
the Rayleigh criterion gives a separation of about $1.22\lambda/D$
radians for two equally bright, mutually incoherent point sources.
Circularly symmetric filters and radial interpolation also use this
profile.

## Notes

The Mexican hat wavelet has a similar central lobe, but it comes from
a derivative of a Gaussian. To compare a sampled besinc with a continuous
transform, account for sampling, truncation and the Fourier normalization.
<!-- /shared -->

## How to check the implementation

The [Besinc generator](../src/signals/generators/kernels.js) evaluates
the series near zero, blends it into the Bessel calculation and then uses
[the order-one routine](../src/math/bessel.js) directly. The
[coefficient derivation](../methods/bessel/README.md) explains how the
library approximates the Bessel functions. The [radial graphics code](../src/signals/generators2d/radialBesselGLSL.js)
uses the same approximations at graphics precision. The example above
checks the signed 1D samples in JavaScript.

For another check, use the [Hankel transform](hankel.md) of a disk.
Its first zero occurs when $D\rho$ reaches the first normalized zero in
the table of forms.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=besinc) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-28, for readability by GPT-6.1 Terra High on 2026-12-28, for illustrations by GPT-6.3 Astra Max on 2026-12-28, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:besinc). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-28.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
