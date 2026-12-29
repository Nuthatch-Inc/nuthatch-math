# Spiral

<!-- Generated from Chirplet article metadata -->

## Summary

A finite-width logarithmic spiral with equally spaced arms.

$$
\theta_k(r)=\theta_0+\alpha\ln(r/r_0)+2\pi k/N
$$

## Parameters

- **Amplitude** ($A_0$) — Signed amplitude of the arm profile
- **Center** ($x_0,y_0$) — Spiral center in signal coordinates
- **Winding Rate** ($\alpha$) — Radians per e-fold increase in radius; 0.5 to 20
- **Number of Arms** ($N$) — Integer from 1 to 12
- **Rotation** ($\theta_0$) — Angle of the first arm at the reference radius, in radians
- **Reference Radius** ($r_0$) — Positive radius at which the first arm has angle $\theta_0$
- **Thickness** ($w$) — Full arm width measured along a circle at fixed radius, in signal pixels
- **Smooth Edge** ($smooth$) — Use a one-pixel cubic transition at each arm edge (default: on)

## Properties

- Equally spaced logarithmic arms
- Finite, bounded amplitude; overlapping arms do not add
- Half-pixel central disk excluded

---

<!-- End generated reference -->

<!-- shared:example -->
## How can you make each doubling of radius turn an arm by a quarter turn?

Use a single arm with reference radius 1. Point it to the right at
that radius and set the winding rate to $\pi/(2\ln 2)$. Use a hard
edge with thickness 1.

| x | y | Amplitude |
| --- | --- | --- |
| 0 | 0 | 0 |
| 1 | 0 | 1 |
| 2 | 0 | 0 |
| 0 | 2 | 1 |
| -4 | 0 | 1 |

Increasing the radius from $r$ to $2r$ adds
$\alpha\ln 2=\pi/2$ to the angle. The arm therefore points up at
radius 2 and left at radius 4. The sample $(2,0)$ misses the arm
because the arc distance there is $\pi$, larger than the half-width.
The center itself is excluded.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'spiral', rows: 16, cols: 16,
  params: {
    numArms: 1, referenceRadius: 1, windingRate: Math.PI / (2 * Math.LN2),
    thickness: 1, smoothEdge: false
  }
})
const points = [[0, 0], [1, 0], [2, 0], [0, 2], [-4, 0]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Amplitude: real[i] }
}))
```

<!-- shared:definition -->
## What the function draws

The generator samples a **finite-width logarithmic spiral**. Relative to the selected center, define

$$
r=\sqrt{(x-x_0)^2+(y-y_0)^2},\qquad
\theta=\operatorname{atan2}(y-y_0,x-x_0).
$$

At each positive radius the arm centers have angles

$$
\theta_k(r)=\theta_0+\alpha\ln(r/r_0)+\frac{2\pi k}{N},
\qquad k=0,\ldots,N-1,
$$

understood modulo $2\pi$. Larger $\alpha$ winds the arms more tightly. For one
arm, an unwrapped angle gives $r=r_0e^{(\theta-\theta_0)/\alpha}$. Positive
rotation is counterclockwise in mathematical coordinates. A downward-positive
image axis reverses its appearance on screen.

## Thickness and edge values

Let $d$ be the shortest arc distance from the sample to an arm **along the circle
of radius $r$**.

$$
d=r\min_{m\in\mathbb Z}
\left|\theta-\theta_0-\alpha\ln(r/r_0)-\frac{2\pi m}{N}\right|.
$$

With hard edges, a sample is $A_0$ when $d\le w/2$ and zero otherwise.
The boundary is included. The width is measured along a circular arc.
The perpendicular distance to the curved centerline can vary.

With smoothing enabled, define

$$
c=\operatorname{clamp}(d-w/2+1/2,0,1),\qquad
f=A_0(1-3c^2+2c^3).
$$

The transition is one signal pixel wide, centered on the nominal edge. For
$w<1$, the two transitions overlap and the centerline may not reach full
amplitude. Overlapping arms use the largest coverage. Negative amplitude reverses the profile's sign.

**Both modes set $f=0$ for $r<0.5$**, avoiding the undefined angle and logarithm
at the center. The field of view crops the pattern. There is no outer cutoff.
The calculation evaluates point samples. Smoothing softens the
edges but does not guarantee alias-free rendering of narrow or tightly wound
arms.

## Scale and rotation

For the ideal centerline, multiplying radius by $s>0$ adds $\alpha\ln s$ to
the arm angle. Equivalently, radially scaling the curve by $s$ gives the same
centerline set as rotating it by $-\alpha\ln s$. The finite-width sampled image
changes under this scaling. Its thickness and excluded central disk stay
fixed in signal pixels unless those lengths are scaled too.
<!-- /shared -->

See the [Spiral implementation](../src/signals/generators2d/spiral.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=spiral) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:spiral). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
