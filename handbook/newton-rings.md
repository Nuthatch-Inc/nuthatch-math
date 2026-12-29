# Newton's Rings

<!-- Generated from Chirplet article metadata -->

## Summary

Concentric interference fringes from a thin air gap between a curved and a flat surface, with dark-ring radii proportional to the square root of order.

```math
I(r_{\mathrm{phys}}) = A_0\left[1 - \cos\!\left(\frac{2\pi n\,r_{\mathrm{phys}}^2}{\lambda |R|}\right)\right],
\qquad r_m = \sqrt{m\,\lambda |R| / n}
```

## Parameters

- **Radius of Curvature** ($R$) — Radius of curvature of the surface in metres; nonzero. Its sign does not change this intensity pattern.
- **Wavelength** ($\lambda$) — Vacuum wavelength in metres. Film Index accounts for the medium in the gap.
- **Film Index** ($n$) — Refractive index of the gap medium.
- **Pixel Pitch** ($\Delta x$) — Physical sample spacing in metres.
- **Amplitude** ($A_0$) — Midpoint of the continuous fringe intensities. For a positive scale, the peak is twice this value.
- **Center X** ($x_0$) — Horizontal center in signal-coordinate pixels.
- **Center Y** ($y_0$) — Vertical center in signal-coordinate pixels.

---

<!-- End generated reference -->

<!-- shared:example -->
## Why is the first bright ring followed by darkness at four pixels?

Use a film with refractive index 1, a surface radius of curvature
of 3.2 mm, a wavelength of 500 nm and a pixel pitch of 10 μm.
Set the intensity scale to 1 and center the contact point at the origin.

| x | y | Intensity |
| --- | --- | --- |
| 0 | 0 | 0.000000 |
| 2 | 0 | 1.000000 |
| 2 | 2 | 2.000000 |
| 4 | 0 | 0.000000 |

In pixel coordinates the reflected intensity becomes
$1-\cos[2\pi(x^2+y^2)/16]$. The first maximum occurs at squared
radius 8, reached at $(2,2)$. At radius 4 the cosine completes a
cycle and the reflected signal vanishes again. This thin-gap model
assumes a phase reversal at one reflection.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'newton-rings', rows: 16, cols: 16,
  params: { filmIndex: 1, radiusOfCurvature: 0.0032, wavelength: 5e-7, pixelPitch: 1e-5 }
})
const points = [[0, 0], [2, 0], [2, 2], [4, 0]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Intensity: real[i] }
}))
```

<!-- shared:definition -->
## Formula and coordinates

Positions $x,y$ and centers $x_0,y_0$ use the signal’s pixel coordinates. Pixel
pitch $\Delta x$ converts these positions to physical length.

$$r_{\mathrm{phys}}^2=(\Delta x)^2[(x-x_0)^2+(y-y_0)^2].$$

With vacuum wavelength $\lambda$, positive gap index $n$ and curvature magnitude
$|R|$, the reflected intensity is

$$I(x,y)=A_0\left[1-\cos\left(\frac{2\pi n r_{\mathrm{phys}}^2}{\lambda |R|}\right)\right]
=2A_0\sin^2\left(\frac{\pi n r_{\mathrm{phys}}^2}{\lambda |R|}\right).$$

The squared-sine form preserves very dim values near a dark fringe. Positive
$A_0$ gives a range from $0$ to $2A_0$. The scale $A_0$ is the midpoint of the continuous
extrema. A finite sampled image need not contain both extrema.
<!-- /shared -->

<!-- shared:radii -->
## Ring positions

Dark and bright radii, measured in metres, obey

$$r_{m,\mathrm{dark}}=\sqrt{\frac{m\lambda |R|}{n}},\qquad
r_{m,\mathrm{bright}}=\sqrt{\frac{(m+1/2)\lambda |R|}{n}},\quad m=0,1,2,\ldots.$$

Divide these radii by $\Delta x$ to locate them in the signal. Successive rings
become closer together as the order increases. Changing wavelength, curvature,
film index or pitch changes their sampled spacing. Reversing the sign of $R$
leaves the intensity unchanged because cosine is even.
<!-- /shared -->

<!-- shared:reference -->
## Reference

[UCSB Physics: Newton’s rings](https://web.physics.ucsb.edu/~lecturedemonstrations/Composer/Pages/84.27.html)
derives the reflection phase reversal, thin-gap approximation and ring radii for
air. The formula above includes the optical path factor for a gap index $n$.
<!-- /shared -->

See the [Newton's Rings implementation](../src/signals/generators2d/optics/newtonRings.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=newton-rings) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:newton-rings). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
