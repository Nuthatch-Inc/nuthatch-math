# 2D Gaussian

<!-- Generated from Chirplet article metadata -->

## Summary

A 2D Gaussian (bell curve) with independent width parameters for each axis and optional rotation.

$$
g(x,y) = A_0 \cdot e^{-\left(\frac{x'^2}{2\sigma_x^2} + \frac{y'^2}{2\sigma_y^2}\right)}
$$

## Parameters

- **Amplitude** ($A_0$) — Signed value at the center
- **Center X** ($x_0$) — Horizontal center position
- **Center Y** ($y_0$) — Vertical center position
- **Sigma X** ($\sigma_x$) — Standard deviation (width) in the rotated x'-direction
- **Sigma Y** ($\sigma_y$) — Standard deviation (width) in the rotated y'-direction
- **Rotation** ($\theta$) — Rotation angle (radians)

## Properties

- Smooth, bell-shaped profile
- Center value $A_0$ at $(x_0, y_0)$; negative amplitude inverts the bell
- Width controlled independently per axis ($\sigma_x$, $\sigma_y$)
- Cartesian separable at multiples of $\pi/2$, or at every angle when isotropic
- Fourier magnitude is Gaussian; widths and amplitude generally change
- Total volume: $2\pi \cdot A_0 \cdot \sigma_x \cdot \sigma_y$

---

<!-- End generated reference -->

<!-- shared:example -->
## How far must you move in each direction to reach the same height?

Start with a unit peak at the origin. Set the horizontal standard
deviation to 2 pixels and the vertical one to 4 pixels. Keep the axes
unrotated.

| x | y | Height |
| --- | --- | --- |
| 0 | 0 | 1 |
| 2 | 0 | 0.606531 |
| 0 | 4 | 0.606531 |
| 2 | 4 | 0.367879 |

A step of 2 along $x$ and a step of 4 along $y$ each put you one
standard deviation from the peak along that axis. Either step alone
gives $e^{-1/2}$. Taking both multiplies the factors and gives $e^{-1}$.
This comparison uses peak normalization. The integral of this Gaussian
over the plane is $2\pi(2)(4)=16\pi$.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'gaussian2d', rows: 16, cols: 16,
  params: { sigmaX: 2, sigmaY: 4 }
})
const points = [[0, 0], [2, 0], [0, 4], [2, 4]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Height: real[i] }
}))
```

<!-- shared:definition -->
## Standard Form

With rotation $\theta=0$, the profile is

```math
g(x,y) = A_0 \cdot \exp\!\left[-\left(\frac{(x - x_0)^2}{2\sigma_x^2} + \frac{(y - y_0)^2}{2\sigma_y^2}\right)\right]
```

The 2D Gaussian is centered at $(x_0, y_0)$ with peak amplitude $A_0$. The widths along $x$ and $y$ are controlled independently by $\sigma_x$ and $\sigma_y$.

## Rotated Form

When $\theta \ne 0$, the function is evaluated in rotated coordinates.

$$
x' = (x - x_0)\cos\theta + (y - y_0)\sin\theta
$$

$$
y' = -(x - x_0)\sin\theta + (y - y_0)\cos\theta
$$

```math
g(x,y) = A_0 \cdot \exp\!\left[-\left(\frac{x'^2}{2\sigma_x^2} + \frac{y'^2}{2\sigma_y^2}\right)\right]
```

## Key Properties

### Separability

When $\theta = 0$, the 2D Gaussian is **Cartesian separable**.

$$
g(x,y) = g_x(x) \cdot g_y(y)
$$

where $g_x(x) = A_0 e^{-(x - x_0)^2/(2\sigma_x^2)}$ and
$g_y(y) = e^{-(y - y_0)^2/(2\sigma_y^2)}$. This also works for negative $A_0$.

For nonzero amplitude and unequal widths, Cartesian separability remains at
rotations that are multiples of $\pi/2$ (the axes may swap). Other angles
introduce an $xy$ cross term, so the function is no longer Cartesian separable.
Equal widths give a separable Gaussian at every angle. At zero amplitude the
function vanishes everywhere and is separable for any widths and angle.

### Isotropy

When $\sigma_x = \sigma_y = \sigma$, the Gaussian is **isotropic** (circularly symmetric).

$$
g(x,y) = A_0 \cdot e^{-r^2/(2\sigma^2)}
$$

where $r = \sqrt{(x - x_0)^2 + (y - y_0)^2}$. Isotropic Gaussians are invariant under rotation.

## Fourier Transform

Using the continuous Fourier transform with frequencies in cycles per coordinate
unit, a Gaussian transforms to another Gaussian with a translation phase.

```math
\mathcal{F}\{g\}(\xi, \eta) = 2\pi \, A_0 \, \sigma_x \, \sigma_y \cdot e^{-2\pi^2(\sigma_x^2 \xi'^2 + \sigma_y^2 \eta'^2)} \cdot e^{-2\pi \mathrm{i}(x_0 \xi + y_0 \eta)}
```

Here $\xi'=\xi\cos\theta+\eta\sin\theta$ and
$\eta'=-\xi\sin\theta+\eta\cos\theta$. The widths, amplitude and phase generally differ between
the spatial and frequency domains. A sampled FFT also includes finite-grid, truncation and
normalization effects.

A narrow Gaussian in space ($\sigma$ small) transforms to a wide Gaussian in frequency, and vice versa.
<!-- /shared -->

See the [2D Gaussian implementation](../src/signals/generators2d/gaussian2DValue.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=gaussian2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:gaussian2d). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
