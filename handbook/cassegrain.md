# Cassegrain Aperture

<!-- Generated from Chirplet article metadata -->

## Summary

An annular pupil: one circular aperture minus a smaller concentric aperture.

$$
A_0\left[\operatorname{CYL}(r/d_o)-\operatorname{CYL}(r/d_i)\right]
$$

## Parameters

- **Amplitude** ($A_0$) — Signed amplitude in the annulus, default 1.
- **Center X** ($x_0$) — Horizontal center in signal coordinates.
- **Center Y** ($y_0$) — Vertical center in signal coordinates.
- **Outer Diameter** ($d_o$) — Positive outer diameter, no smaller than the inner diameter.
- **Inner Diameter** ($d_i$) — Central obstruction diameter, from zero through the outer diameter. Zero removes the obstruction; equal diameters give an empty aperture.

---

<!-- End generated reference -->

<!-- shared:example -->
## What fraction of the intensity reaches each rim?

Let a unit field fall on a circular opening of diameter 8 with a
concentric obstruction of diameter 4. Take the center as the origin.
The relative intensity just behind the pupil is the square of the
field magnitude.

| x | y | Field | Intensity |
| --- | --- | --- | --- |
| 0 | 0 | 0 | 0 |
| 2 | 0 | 0.500000 | 0.250000 |
| 3 | 0 | 1 | 1 |
| 4 | 0 | 0.500000 | 0.250000 |
| 5 | 0 | 0 | 0 |

Subtract the smaller disk from the larger one. At radius 2 the
subtraction gives $1-1/2$, and at radius 4 it gives $1/2-0$. Both rims
transmit a quarter of the incident intensity at a sample exactly on the
circle. This calculation gives the field and intensity in the pupil
plane, before propagation.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'cassegrain', rows: 16, cols: 16,
  params: { width: 8, width2: 4 }
})
const points = [[0, 0], [2, 0], [3, 0], [4, 0], [5, 0]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Field: real[i], Intensity: real[i] ** 2 }
}))
```

<!-- shared:definition -->
## Formula and edges

Let $r=\sqrt{(x-x_0)^2+(y-y_0)^2}$, with $d_o>0$ and $0<d_i\le d_o$. Then

$$f(x,y)=A_0\left[\operatorname{CYL}(r/d_o)-\operatorname{CYL}(r/d_i)\right].$$

Each Cylinder has value 1 inside its circle, 1/2 exactly on its boundary and zero
outside. For $0<d_i<d_o$, the annulus consequently has full amplitude between the
circles and **half amplitude on both circles**. Both the obscured interior and
the exterior have value zero. If the diameters are equal, the two Cylinders
cancel everywhere, including their boundaries.

When $d_i=0$, omit the second term. The result is a complete Cylinder, including
its center. This special case avoids division by zero and does not leave a
single missing sample at the origin.
<!-- /shared -->

<!-- shared:area -->
## Obscuration and area

The obscuration ratio is $\epsilon=d_i/d_o$. Zero means an unobscured disk.
Increasing it leaves a progressively thinner annulus. Its continuous open area
is

$$\mathcal A=\frac{\pi}{4}(d_o^2-d_i^2)
=\frac{\pi d_o^2}{4}(1-\epsilon^2).$$

Half-height boundary values do not change the continuous area because the
boundary curves have zero area. A finite sum of pixel values only approximates
this area.

## Continuous Fourier transform

With $`\widehat f(f_x,f_y)=\iint f(x,y)e^{-2\pi\mathrm{i}(f_xx+f_yy)}\,dx\,dy`$,
$\rho=\sqrt{f_x^2+f_y^2}$ and normalized
$\operatorname{SOMB}(u)=2J_1(\pi u)/(\pi u)$, $\operatorname{SOMB}(0)=1$,

$$\widehat f=A_0e^{-2\pi\mathrm{i}(f_xx_0+f_yy_0)}
\left[\frac{\pi d_o^2}{4}\operatorname{SOMB}(d_o\rho)
-\frac{\pi d_i^2}{4}\operatorname{SOMB}(d_i\rho)\right].$$

The second term vanishes for zero inner diameter. At zero frequency the value
is $A_0\mathcal A$. The translation factor changes phase while preserving magnitude. This is
a continuous transform identity. A finite FFT also reflects sampling, field of
view and the selected FFT normalization.

A central obstruction can narrow the central diffraction peak while moving
relative energy into surrounding rings. The ability to distinguish nearby features depends on contrast, throughput
and the resolution criterion as well as peak width. For intensity from coherent pupil
propagation, use the squared magnitude of the propagated complex field.
<!-- /shared -->

See the [Cassegrain Aperture implementation](../src/signals/generators2d/apertures.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=cassegrain) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:cassegrain). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
