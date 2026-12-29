# SOMB (Sombrero/Besinc)

<!-- Generated from Chirplet article metadata -->

## Summary

Circularly symmetric sinc-like function; Fourier partner of cylinder (CYL). Named for sombrero shape.

$$
SOMB(r) = \frac{2J_1(\pi r)}{\pi r}
$$

## Parameters

- **Form** — Normalized includes π in the argument; unnormalized omits it. Shared remembered choice for newly created sinc-family functions; peak height is unchanged.
- **Amplitude** ($A_0$) — Signed value at the center
- **Center X** ($x_0$) — Horizontal center position
- **Center Y** ($y_0$) — Vertical center position
- **Diameter Scale** ($d$) — Scaling parameter: SOMB(r/d)

## Properties

- SOMB(0) = 1 (limiting value)
- Normalized form: first zero at r = 1.22 (first zero of J₁)
- Normalized form has unit peak, not unit volume: radial improper integral $4/\pi$
- Fourier partner of CYL
- Amplitude envelope decays as $r^{-3/2}$ (faster than SINC)

---

<!-- End generated reference -->

<!-- shared:example -->
## How can a bright ring come from a negative field?

Take the normalized SOMB function with scale 2 and unit central
amplitude. Sample the field along the positive horizontal axis and
square it to obtain relative intensity.

| x | y | Field | Intensity |
| --- | --- | --- | --- |
| 0 | 0 | 1.000000 | 1.000000 |
| 1 | 0 | 0.721703 | 0.520855 |
| 2 | 0 | 0.181192 | 0.032830 |
| 3 | 0 | -0.119539 | 0.014290 |
| 4 | 0 | -0.067603 | 0.004570 |

The first zero falls near $2(1.21967)=2.43934$ pixels. Beyond that
radius the sign reverses while the squared field remains positive.
To check the amplitudes independently, substitute $u=\pi x/2$ into
the convergent series $\sum_{k=0}^{\infty}(-1)^k(u/2)^{2k}/[k!(k+1)!]$.
At the origin only the first term contributes.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'somb', rows: 16, cols: 16,
  params: { width: 2, convention: 'normalized' }
})
const points = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Field: real[i], Intensity: real[i] ** 2 }
}))
```

<!-- shared:definition -->
## Definition

The **SOMB** (sombrero) function is the 2D Fourier partner of the cylinder function.

$$
SOMB(r) = \frac{2J_1(\pi r)}{\pi r}
$$

where $J_1$ is the Bessel function of the first kind, order 1.

Also called **Besinc** or **jinc**, with normalization varying between sources.
This is a signed diffraction-field profile. Its square gives the normalized
**Airy intensity pattern**.

## Central Value

At the origin, L’Hôpital’s rule gives

$$
SOMB(0) = \lim_{r \to 0} \frac{2J_1(\pi r)}{\pi r} = 1
$$

## Zero Crossings

The normalized SOMB function has zeros near $r = 1.22, 2.23, 3.24, \ldots$.

| Zero | Location      | Approx. |
| ---- | ------------- | ------- |
| 1st  | $\zeta_1/\pi$ | 1.220   |
| 2nd  | $\zeta_2/\pi$ | 2.233   |
| 3rd  | $\zeta_3/\pi$ | 3.238   |

where $\zeta_k$ is the $`k`$th positive zero of $J_1$.

## Scaled Form

$$
f(x,y) = A_0 SOMB\left(\frac{r}{d}\right),\qquad r=\sqrt{(x-x_0)^2+(y-y_0)^2}
$$

The center value is $A_0$. With the normalized argument the first
positive zero is at $r\approx 1.21967|d|$. With the unnormalized
argument it is at $r\approx 3.83171|d|$.
<!-- /shared -->

<!-- shared:transform -->
## Volume

```math
2\pi \int_0^R SOMB(r)\,r\,dr = \frac{4}{\pi}\bigl[1-J_0(\pi R)\bigr]
```

As the disk radius $R$ grows, this approaches $4/\pi$. This is a
**radial improper integral**. The absolute integral over the plane diverges.
For amplitude $A_0$ and scale $d$, the corresponding limit is $4A_0d^2/\pi$.
The identity follows by integrating $J_1$, using the
[Bessel integration identity](https://dlmf.nist.gov/10.22.E1).

## Fourier Transform Pair

```math
\mathcal{F}\{CYL(r/d)\} = \frac{\pi d^2}{4} \cdot SOMB(d\rho)
```

Here CYL is a unit-height disk of diameter $d$, centered at the origin,
and $\rho = \sqrt{\xi^2 + \eta^2}$ is radial spatial frequency in cycles per
coordinate unit. The factor $\pi d^2/4$ is the disk area, hence its DC value.
Amplitude scales the transform. Translation adds a phase factor. This continuous
transform pair describes the ideal functions. Sampled, finite FFT results also
depend on grid spacing, truncation and FFT normalization.

This is the **2D analog** of the RECT ↔ SINC relationship.

## Comparison with SINC

| Property   | SINC (separable) | SOMB (circular) |
| ---------- | ---------------- | --------------- |
| First zero along an axis | $r = 1.0$ | $r = 1.22$ |
| Envelope along an axis | $r^{-1}$ | $r^{-3/2}$ |
| Partner    | RECT             | CYL             |
| Symmetry   | 4-fold           | Circular        |

The SOMB decays faster because of the extra $\sqrt{r}$ in the Bessel function envelope.

## Airy Pattern

Illuminate a circular aperture with a uniform monochromatic plane wave
traveling along the lens axis.
In the paraxial approximation, the intensity in the focal plane of
an ideal lens forms an Airy pattern. Using the normalized SOMB,

$$
I(r) \propto SOMB^2\left(\frac{D r}{\lambda f}\right)
$$

Here $r$ is the distance from the center of the pattern in the focal
plane. The aperture diameter is $D$, the wavelength is $\lambda$ and
the focal length is $f$. Express all four lengths in the same units
so that the argument of SOMB is dimensionless.
<!-- /shared -->

See the [SOMB (Sombrero/Besinc) implementation](../src/signals/generators2d/polar.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=somb) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:somb). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-28.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
