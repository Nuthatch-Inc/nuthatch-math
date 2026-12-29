# 2D Chirp (Quadratic-Phase)

<!-- Generated from Chirplet article metadata -->

## Summary

Complex exponential with quadratically varying phase. Separable chirp rates along rotated axes.

```math
f(x,y) = A_0 \exp\!\left[\mathrm{i}\pi\left(\alpha_x x'^2 + \alpha_y y'^2\right)\right]
```

## Parameters

- **Amplitude** ($A_0$) — Signed amplitude; magnitude is its absolute value.
- **Center X** ($x_0$) — Horizontal center of the chirp pattern.
- **Center Y** ($y_0$) — Vertical center of the chirp pattern.
- **Chirp Rate X** ($\alpha_x$) — Local spatial-frequency slope along the rotated $x'$ axis, in cycles per pixel².
- **Chirp Rate Y** ($\alpha_y$) — Local spatial-frequency slope along the rotated $y'$ axis, in cycles per pixel².
- **Rotation** ($\theta$) — Rotation angle of the principal axes, in radians.

## Properties

- Constant magnitude everywhere: $|f| = |A_0|$
- Phase varies quadratically; rate signs determine sweep direction
- Circularly symmetric when $\alpha_x = \alpha_y$
- Instantaneous frequency varies linearly with position

---

<!-- End generated reference -->

<!-- shared:example -->
## How far does the phase advance in each pixel?

Give both axes a chirp rate of $1/16$ cycle per pixel squared.
For a unit field centered at the origin, the phase on the horizontal
axis is $\pi x^2/16$. Read successive samples from left to right.

| x | y | Real | Imaginary |
| --- | --- | --- | --- |
| 0 | 0 | 1.000000 | 0.000000 |
| 1 | 0 | 0.980785 | 0.195090 |
| 2 | 0 | 0.707107 | 0.707107 |
| 3 | 0 | -0.195090 | 0.980785 |
| 4 | 0 | -1.000000 | 0.000000 |

Between $x$ and $x+1$, the phase increases by $(2x+1)\pi/16$.
The step from 3 to 4 spans seven times the angle of the first step.
The real and imaginary components still lie on the unit circle, so
their squares add to 1. The phase difference between adjacent samples
becomes ambiguous once it reaches half a turn.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real, imag } = generate2D({
  type: 'chirp2d', rows: 16, cols: 16,
  params: { chirpRateX: 1/16, chirpRateY: 1/16 }
})
const points = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Real: real[i], Imaginary: imag[i] }
}))
```

<!-- shared:definition -->
## Definition

The **2D chirp** is a complex exponential whose phase varies quadratically.

```math
f(x,y) = A_0 \exp\!\left[\mathrm{i}\pi\left(\alpha_x x'^2 + \alpha_y y'^2\right)\right]
```

where the rotated coordinates are

$$x' = (x - x_0)\cos\theta + (y - y_0)\sin\theta$$
$$y' = -(x - x_0)\sin\theta + (y - y_0)\cos\theta$$

When $\alpha_x = \alpha_y=\alpha$, for any rotation, this reduces to the circularly symmetric chirp $A_0 \exp[\mathrm{i}\pi\alpha r^2]$.

## Real and Imaginary Parts

The complex field combines a cosine and a sine with a common phase.

| Variant                | Formula                                        | Output         |
| ---------------------- | ---------------------------------------------- | -------------- |
| **Chirp 2D** (complex) | $A_0 e^{\mathrm{i}\pi(\alpha_x x'^2 + \alpha_y y'^2)}$  | Complex-valued |
| **Chirp (Cosine)**     | $A_0 \cos[\pi(\alpha_x x'^2 + \alpha_y y'^2)]$ | Real part      |
| **Chirp (Sine)**       | $A_0 \sin[\pi(\alpha_x x'^2 + \alpha_y y'^2)]$ | Imaginary part |

All three share the same parameters.

## Instantaneous Frequency

The phase is $\Phi(x',y') = \pi(\alpha_x x'^2 + \alpha_y y'^2)$. The local spatial frequencies along the rotated axes are

$$\xi'_{local} = \frac{1}{2\pi}\frac{\partial\Phi}{\partial x'} = \alpha_x x'$$

$$\eta'_{local} = \frac{1}{2\pi}\frac{\partial\Phi}{\partial y'} = \alpha_y y'$$

The signed frequencies vary linearly with position. Reversing both rates
conjugates the complex chirp for real $A_0$. The chirp rate parameters control how quickly the fringes compress. Larger $|\alpha|$ means more closely spaced fringes.

## Parameters, Contours and Sampling

All parameters must be finite. Positive or negative rates are allowed. If both
rates are zero, the complex and cosine forms equal $A_0$, and the sine form is
zero. Negative amplitude adds a phase of $\pi$ to a nonzero complex chirp. Its
magnitude remains $|A_0|$.

Equal nonzero rates give circular phase contours, regardless of rotation. Unequal rates
with the same sign give elliptical contours. Opposite signs give hyperbolic
ones. The **unwrapped phase** changes along a path across the fringes while the magnitude stays constant.
The real and imaginary components oscillate, producing the visible fringes.
<!-- /shared -->

<!-- shared:sampling -->
## Sampling the phase

The frequency components on the sampling axes are

$$
\xi=\alpha_x x'\cos\theta-\alpha_y y'\sin\theta,\qquad
\eta=\alpha_x x'\sin\theta+\alpha_y y'\cos\theta.
$$

Where their magnitudes approach or exceed 0.5 cycles/pixel, the pixel grid
cannot reliably resolve the local fringes. A chirp with a nonzero rate has unbounded frequency over the
whole plane, so a finite sampling rate cannot represent it everywhere without
aliasing.
<!-- /shared -->

<!-- shared:transform -->
## Fourier Transform

For nonzero $\alpha$, with continuous kernel $e^{-2\pi\mathrm{i} x\xi}$,

```math
\mathcal F\{e^{\mathrm{i}\pi\alpha x^2}\}
=\frac{e^{\mathrm{i}\,\operatorname{sgn}(\alpha)\pi/4}}{\sqrt{|\alpha|}}
 e^{-\mathrm{i}\pi\xi^2/\alpha}.
```

For the unshifted, unrotated 2D complex chirp with both rates nonzero,

```math
F(\xi,\eta)=\frac{A_0e^{\mathrm{i}\pi[\operatorname{sgn}(\alpha_x)+\operatorname{sgn}(\alpha_y)]/4}}
{\sqrt{|\alpha_x\alpha_y|}}
\exp\!\left[-\mathrm{i}\pi\left(\frac{\xi^2}{\alpha_x}+\frac{\eta^2}{\alpha_y}\right)\right].
```

These are oscillatory/distributional transforms of infinite-support chirps.
A zero rate gives a Dirac factor on that axis instead of a reciprocal-rate
formula. Translations add a linear phase factor. Rotations rotate frequency
coordinates. A finite sampled FFT also includes truncation and sampling effects.

## Fresnel Diffraction

The 2D chirp appears in the kernel of **Fresnel diffraction**.

```math
U(x,y,z) \propto \iint U(x',y',0) \cdot \exp\!\left[\frac{\mathrm{i}\pi}{\lambda z}\left((x-x')^2 + (y-y')^2\right)\right] dx'\,dy'
```

With spatial coordinates in metres the quadratic coefficient is
$1/(\lambda z)$. For square pixels of pitch $\Delta$ metres, enter
$\alpha_x=\alpha_y=\Delta^2/(\lambda z)$ in cycles per pixel². For example,
10 µm pixels, a wavelength of 500 nm and a distance of 3.2 mm give the
rates 0.0625 cycles per pixel² along both axes.
<!-- /shared -->

See the [2D Chirp (Quadratic-Phase) implementation](../src/signals/generators2d/complex.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=chirp2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:chirp2d). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
