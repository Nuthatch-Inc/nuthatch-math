# Spoke Target

<!-- Generated from Chirplet article metadata -->

## Summary

A smooth angular cosine in a circular aperture.

```math
I(x,y)=\begin{cases}\tfrac12[1+C\,\cos(N\theta)]&r\le D/2\\0&r\gt D/2\end{cases}
```

## Parameters

- **Cycle Count** ($N$) — Number of complete cosine cycles around a circle: an integer from 1 to 512, default 36.
- **Diameter** ($D$) — Positive outer diameter in samples. Defaults to the smaller grid dimension.
- **Contrast** ($C$) — Modulation in [-1, 1], default 1. Zero makes a grey disk; a negative value exchanges light and dark.
- **Center X** ($x_0$) — Horizontal center in signal coordinates, default 0.
- **Center Y** ($y_0$) — Vertical center in signal coordinates, default 0.

---

<!-- End generated reference -->

<!-- shared:example -->
## How does the gray level vary between the bright and dark spokes?

Use a smooth target with two cycles per revolution, diameter 12 and
contrast 1. Take points in the first quadrant, starting on the
horizontal axis and ending on the vertical axis.

| x | y | Intensity |
| --- | --- | --- |
| 3 | 0 | 1.000000 |
| 2 | 1 | 0.800000 |
| 4 | 2 | 0.800000 |
| 1 | 1 | 0.500000 |
| 1 | 2 | 0.200000 |
| 0 | 3 | 0.000000 |

With two cycles, the intensity is
$(1+\cos 2\theta)/2=\cos^2\theta=x^2/(x^2+y^2)$ away from the
center inside the disk. At $(2,1)$ this is $4/5$. Doubling both
coordinates leaves the angle unchanged, so $(4,2)$ gives the same
reading. At the center this ratio has no defined value.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'spoke-target', rows: 16, cols: 16,
  params: { spokeCount: 2, diameter: 12, contrast: 1 }
})
const points = [[3, 0], [2, 1], [4, 2], [1, 1], [1, 2], [0, 3]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Intensity: real[i] }
}))
```

<!-- shared:definition -->
## Formula and parameters

Let $r=\sqrt{(x-x_0)^2+(y-y_0)^2}$ and
$\theta=\mathrm{atan2}(y-y_0,x-x_0)$ for $r\gt0$. Then

```math
I(x,y)=\begin{cases}\tfrac12[1+C\,\cos(N\theta)]&r\le D/2,\\0&r\gt D/2.\end{cases}
```

The formula includes the outer circle at full value. For nonzero contrast,
the intensity near the center depends on the direction of approach.
At the center the generator uses $\theta=0$, giving $(1+C)/2$. With zero
contrast the entire disk has value $1/2$.

The cosine changes smoothly between its light and dark extrema away from the center and the outer circular edge.

One light spoke and one dark spoke make one complete cycle. Reversing
contrast exchanges light and dark. The continuous angular mean around
each circle of positive radius in the disk is $1/2$. The mean of the
sampled pixels may differ. Inside the disk the intensity lies between
$(1-|C|)/2$ and $(1+|C|)/2$. Outside it is zero. The result is real valued,
although it can be assigned to the imaginary channel of a complex signal.
<!-- /shared -->

<!-- shared:sampling -->
## Sampling and interpretation

There are $N$ cycles around a circle of circumference $2\pi r$.
The tangential spatial frequency is therefore $\nu(r)=N/(2\pi r)$ cycles per sample.
It increases toward the center, but a finite pixel grid cannot resolve arbitrary
frequency. This generator evaluates the pattern at pixel centers. Narrow wedges and rapid oscillations can alias.

The target can demonstrate blur and direction-dependent contrast. Resolving
features closer to the center corresponds to higher resolved spatial frequency.
For focus comparisons, look for a **smaller unresolved central region**. Do not
interpret a visible grey disk as an exact optical cutoff. Quantitative MTF work
needs a stated contrast criterion, adequate sampling, and a defined analysis
procedure. The hard-edged star also contains angular harmonics. The smooth spoke
target contains a single cosine harmonic on each circle, before sampling.

For an example of measurement methodology, see NIST's
[Evaluation of Lateral Resolution of Light Field Cameras](https://www.nist.gov/publications/evaluation-lateral-resolution-light-field-cameras).
<!-- /shared -->

See the [Spoke Target implementation](../src/signals/generators2d/optics/radialTargetShape.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=spoke-target) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:spoke-target). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
