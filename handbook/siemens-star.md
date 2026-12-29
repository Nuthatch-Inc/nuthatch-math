# Siemens Star

<!-- Generated from Chirplet article metadata -->

## Summary

Alternating radial wedges in a circular aperture.

```math
I(x,y)=\begin{cases}\tfrac12[1+C\,\operatorname{sgn}\!\left(\cos(N\theta/2)\right)]&r\le D/2\\0&r>D/2\end{cases}
```

## Parameters

- **Wedge Count** ($N$) — Even number of alternating light and dark wedges, from 2 to 512. The default 36 wedges give 18 complete cycles.
- **Diameter** ($D$) — Positive outer diameter in samples. Defaults to the smaller grid dimension.
- **Contrast** ($C$) — Modulation in [-1, 1], default 1. Zero makes a grey disk; a negative value exchanges light and dark.
- **Center X** ($x_0$) — Horizontal center in signal coordinates, default 0.
- **Center Y** ($y_0$) — Vertical center in signal coordinates, default 0.

---

<!-- End generated reference -->

<!-- shared:example -->
## Why can a black and white star contain gray samples?

Use four alternating wedges in a disk of diameter 8, with contrast
1. The angular factor has two cycles per revolution. Look at the
positive horizontal axis, the diagonal and the positive vertical axis.

| x | y | Intensity |
| --- | --- | --- |
| 3 | 0 | 1 |
| 2 | 2 | 0.500000 |
| 0 | 3 | 0 |
| -2 | 2 | 0.500000 |
| -3 | 0 | 1 |

On the diagonal $\theta=\pi/4$ and $\cos(2\theta)=0$, so the boundary
takes the mean level $1/2$. On the horizontal and vertical axes the
cosine is respectively 1 and $-1$. The midpoint value at a boundary
is a sampling convention. It can appear even without optical blur.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'siemens-star', rows: 16, cols: 16,
  params: { spokeCount: 4, diameter: 8, contrast: 1 }
})
const points = [[3, 0], [2, 2], [0, 3], [-2, 2], [-3, 0]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Intensity: real[i] }
}))
```

<!-- shared:definition -->
## Formula and parameters

Let $r=\sqrt{(x-x_0)^2+(y-y_0)^2}$ and
$\theta=\operatorname{atan2}(y-y_0,x-x_0)$ for $r>0$. Then

```math
I(x,y)=\begin{cases}\tfrac12[1+C\,\operatorname{sgn}\!\left(\cos(N\theta/2)\right)]&r\le D/2,\\0&r>D/2.\end{cases}
```

The formula includes the outer circle at full value. For nonzero contrast,
approaching the center through different wedges gives different intensities.
At the center the generator uses $\theta=0$, giving $(1+C)/2$. With zero
contrast the entire disk has value $1/2$.

At a wedge boundary $\cos(N\theta/2)=0$, the sign function takes $\operatorname{sgn}(0)=0$, so that sample has mean intensity $1/2$.

One light wedge and one dark wedge make one complete cycle. Reversing
contrast exchanges light and dark. The continuous angular mean around
each circle of positive radius in the disk is $1/2$. The mean of the
sampled pixels may differ. Inside the disk the intensity lies between
$(1-|C|)/2$ and $(1+|C|)/2$. Outside it is zero. The result is real valued,
although it can be assigned to the imaginary channel of a complex signal.
<!-- /shared -->

<!-- shared:sampling -->
## Sampling and interpretation

There are $N/2$ cycles around a circle of circumference $2\pi r$.
The tangential spatial frequency is therefore $\nu(r)=N/(4\pi r)$ cycles per sample.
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

See the [Siemens Star implementation](../src/signals/generators2d/optics/radialTargetShape.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=siemens-star) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:siemens-star). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
