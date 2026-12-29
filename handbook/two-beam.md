# Two-Beam Interference

<!-- Generated from Chirplet article metadata -->

## Summary

Straight intensity fringes from two plane waves, with adjustable intensities and degree of coherence.

```math
I=I_1+I_2+2\sqrt{I_1I_2}\,\gamma\cos\!\left(2\pi[f_x(x-x_0)+f_y(y-y_0)]+\Delta\phi\right)
```

## Parameters

- **Intensity 1** ($I_1$) — Nonnegative intensity of the first beam
- **Intensity 2** ($I_2$) — Nonnegative intensity of the second beam
- **Fringe Frequency X** ($f_x$) — Horizontal phase frequency, in cycles per signal pixel
- **Fringe Frequency Y** ($f_y$) — Vertical phase frequency, in cycles per signal pixel
- **Coherence** ($\gamma$) — Magnitude of the degree of mutual coherence, from 0 to 1; sets the interference strength for a given pair of intensities
- **Phase Offset** ($\Delta\phi$) — Relative phase in radians
- **Center X** ($x_0$) — Horizontal coordinate in pixels of the point where the relative phase equals the phase offset.
- **Center Y** ($y_0$) — Vertical coordinate in pixels of that phase reference point.

---

<!-- End generated reference -->

<!-- shared:example -->
## Can partial coherence wash out a dark fringe?

Combine two beams of equal intensity 1 with a horizontal fringe
frequency of $1/4$ cycle per pixel and zero phase offset. Compare
full coherence with coherence magnitude $1/2$.

| x | Full | Partial |
| --- | --- | --- |
| 0 | 4.000000 | 3.000000 |
| 1 | 2.000000 | 2.000000 |
| 2 | 0.000000 | 1.000000 |
| 3 | 2.000000 | 2.000000 |
| 4 | 4.000000 | 3.000000 |

The horizontal phase advances by $\pi/2$ per pixel, so the cosine
takes values $1,0,-1,0,1$. The intensity is $2+2\gamma\cos\Phi$.
Halving $\gamma$ moves both extrema halfway toward the mean level
of 2. The visibility drops from 1 to $1/2$. These values describe
detected intensity, so they do not specify the optical field phase.
<!-- /shared -->

## Run the example

Use the row through the origin, row 4 counting from zero. Column 8 has $x=0$.

```js
import { generate2D } from '@nuthatch/math/generate2d'

function fringes(coherence) {
  return generate2D({
    type: 'two-beam', rows: 8, cols: 16,
    params: { intensity1: 1, intensity2: 1, coherence, fringeFreqX: 0.25 }
  }).real
}

const full = fringes(1)
const partial = fringes(0.5)
console.table([0, 1, 2, 3, 4].map(x => {
  const i = 4 * 16 + 8 + x
  return { x, Full: full[i], Partial: partial[i] }
}))
```

<!-- shared:definition -->
Two-Beam Interference generates a **real intensity pattern**. Define the relative phase

$$
\Phi=2\pi[f_x(x-x_0)+f_y(y-y_0)]+\Delta\phi.
$$

For fully coherent beams, add their complex amplitudes and take the magnitude
squared.

$$
I=\left|\sqrt{I_1}+\sqrt{I_2}e^{\mathrm{i}\Phi}\right|^2
 =I_1+I_2+2\sqrt{I_1I_2}\cos\Phi.
$$

Partial coherence multiplies the interference term by $0\le\gamma\le1$.

```math
I=I_1+I_2+2\sqrt{I_1I_2}\,\gamma\cos\Phi.
```

Here $\gamma$ is the nonnegative magnitude of the degree of coherence. Any
coherence phase is included in $\Delta\phi$. Both intensities must be nonnegative.
<!-- /shared -->

<!-- shared:visibility -->
## Visibility and intensity limits

Sweeping relative phase through a full cycle gives the intensity limits

$$
I_{\min}=I_1+I_2-2\sqrt{I_1I_2}\gamma,\qquad
I_{\max}=I_1+I_2+2\sqrt{I_1I_2}\gamma.
$$

For $I_1+I_2\gt0$, its fringe visibility is

$$
V=\frac{I_{\max}-I_{\min}}{I_{\max}+I_{\min}}
 =\frac{2\sqrt{I_1I_2}}{I_1+I_2}\gamma.
$$

For positive coherence, visibility equals $\gamma$ only for equal nonzero beam intensities. At zero coherence, visibility is zero for any positive total intensity.
For example, $I_1=1$, $I_2=4$ and $\gamma=1$ give intensities from 1 to 9,
and visibility 0.8. Unequal beams do not cancel completely. A zero beam or zero
coherence produces the constant $I_1+I_2$. With both beams zero, the signal is
zero and visibility is undefined. A finite sampled window need not contain the
continuous maximum or minimum.

## Frequency, orientation and phase

The vector $(f_x,f_y)$ points across the fringes. The bright lines run
perpendicular to it. For a nonzero frequency vector, their spacing is
$1/\sqrt{f_x^2+f_y^2}$ signal pixels. Specifying the two frequency components
directly determines the spacing without requiring a wavelength or the
angle between physical beams.
Changing the phase shifts the fringes without changing their spacing. When both
frequencies are zero, phase changes a spatially constant intensity instead.
<!-- /shared -->

See the [Two-Beam Interference implementation](../src/signals/generators2d/optics/twoBeam.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=two-beam) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:two-beam). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
