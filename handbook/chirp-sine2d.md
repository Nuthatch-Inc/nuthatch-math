# 2D Chirp (Sine)

<!-- Generated from Chirplet article metadata -->

## Summary

Real-valued sine component of the 2D complex chirp. Quadratically varying phase along rotated axes.

```math
f(x,y) = A_0 \sin\!\left[\pi\left(\alpha_x x'^2 + \alpha_y y'^2\right)\right]
```

## Parameters

- **Amplitude** ($A_0$) — Signed amplitude; absolute value bounds the output.
- **Center X** ($x_0$) — Horizontal center of the chirp pattern.
- **Center Y** ($y_0$) — Vertical center of the chirp pattern.
- **Chirp Rate X** ($\alpha_x$) — Local spatial-frequency slope along the rotated $x'$ axis, in cycles per pixel².
- **Chirp Rate Y** ($\alpha_y$) — Local spatial-frequency slope along the rotated $y'$ axis, in cycles per pixel².
- **Rotation** ($\theta$) — Rotation angle of the principal axes, in radians.

## Properties

- Values lie between $-|A_0|$ and $+|A_0|$; a finite grid may not attain the endpoints
- Imaginary part of the complex chirp: $\text{Im}[A_0 e^{\mathrm{i}\pi(\alpha_x x'^2 + \alpha_y y'^2)}]$
- Zero at the center (unlike the cosine variant)
- Circularly symmetric fringes when $\alpha_x = \alpha_y$

---

<!-- End generated reference -->

<!-- shared:example -->
## Which diagonals stay at zero when the chirp rates have opposite signs?

Set the horizontal rate to $1/8$ and the vertical rate to $-1/8$
cycle per pixel squared. Use unit amplitude, zero rotation and an
origin at the center of the chirp. Compare the axes and diagonals
at a distance of two samples along each coordinate.

| x | y | Sine |
| --- | --- | --- |
| 2 | 0 | 1 |
| 0 | 2 | -1 |
| 2 | 2 | 0 |
| 2 | -2 | 0 |

The sine argument is $\pi(x^2-y^2)/8$. Interchanging the axes
changes its sign, so the two axial readings are opposites. Both
$x=y$ and $x=-y$ make the difference of squares vanish everywhere
along the line. A zero reading elsewhere can also indicate an integer
multiple of $\pi$.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'chirp-sine2d', rows: 16, cols: 16,
  params: { chirpRateX: 1/8, chirpRateY: -1/8 }
})
const points = [[2, 0], [0, 2], [2, 2], [2, -2]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Sine: real[i] }
}))
```

<!-- shared:definition -->
## Definition

The **2D chirp (sine)** extracts the imaginary part of the complex chirp.

```math
f(x,y) = A_0 \sin\!\left[\pi\left(\alpha_x x'^2 + \alpha_y y'^2\right)\right]
```

where the rotated coordinates are

$$x' = (x - x_0)\cos\theta + (y - y_0)\sin\theta$$
$$y' = -(x - x_0)\sin\theta + (y - y_0)\cos\theta$$

## Relationship to Complex Chirp

The complex chirp $e^{\mathrm{i}\pi(\alpha_x x'^2 + \alpha_y y'^2)}$ has the following components.

| Component                 | Formula                                    |
| ------------------------- | ------------------------------------------ |
| **Cosine** (real part)    | $\cos[\pi(\alpha_x x'^2 + \alpha_y y'^2)]$ |
| **Sine** (imaginary part) | $\sin[\pi(\alpha_x x'^2 + \alpha_y y'^2)]$ |

This function provides the sine (imaginary) component as a real-valued signal.

## Behavior at the Center

At the center point $(x_0, y_0)$, where $x' = y' = 0$, the value is

$$f(x_0, y_0) = A_0 \sin(0) = 0$$

The sine chirp is always zero at its center, unlike the cosine chirp which equals $A_0$ at center.

## Instantaneous Frequency

The phase is $\Phi(x',y') = \pi(\alpha_x x'^2 + \alpha_y y'^2)$, giving local spatial frequencies

$$\xi'_{local} = \alpha_x x', \qquad \eta'_{local} = \alpha_y y'$$

Signed frequency varies linearly with position. Larger $|\alpha|$ produces more closely spaced fringes.

## Parameters and Numerical Limits

Both rates may be positive, zero or negative. All parameters must be finite.
Reversing both rates negates the sine output and leaves the cosine output
unchanged. Equal nonzero rates give circular fringes for any rotation. The rate is a
frequency slope in cycles per pixel², corresponding to $\pm1/a^2$ for a
quadratic-phase width $a$.
<!-- /shared -->

See the [2D Chirp (Sine) implementation](../src/signals/generators2d/complex.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=chirp-sine2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:chirp-sine2d). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
