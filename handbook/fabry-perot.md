# Fabry–Pérot Fringes

<!-- Generated from Chirplet article metadata -->

## Summary

Sampled Airy transmission for an ideal lossless cavity, with a quadratic phase that produces concentric rings.

$$
I(\delta) = \frac{A_0}{1 + F\sin^2(\delta/2)},
\qquad F = \frac{4R}{(1 - R)^2}
$$

## Parameters

- **Reflectance** ($R$) — Mirror power reflectance, in [0,1), controlling fringe sharpness; the control limits it to 0.9999.
- **Amplitude** ($A_0$) — Value at resonance. For positive amplitude this is the peak transmitted intensity.
- **Ring Rate** ($\beta$) — Quadratic phase rate in radians per signal pixel squared.
- **Phase Offset** ($\phi_0$) — On-axis round-trip phase in radians; shifts the ring orders.
- **Center X** ($x_0$) — Horizontal center in signal-coordinate pixels.
- **Center Y** ($y_0$) — Vertical center in signal-coordinate pixels.

---

<!-- End generated reference -->

<!-- shared:example -->
## How far does transmission fall between resonances?

Use identical lossless mirrors with power reflectance $R=1/2$.
Let the peak transmission be 1, set the phase offset to zero and
choose a ring rate of $\pi/4$ radians per pixel squared.

| x | y | Transmission |
| --- | --- | --- |
| 0 | 0 | 1.000000 |
| 1 | 1 | 0.200000 |
| 2 | 0 | 0.111111 |
| 2 | 2 | 1.000000 |

At $(2,0)$ the phase is $-\pi$. Here $F=8$, so the transmission
falls to $1/(1+8)=1/9$. At $(2,2)$ the squared radius doubles,
the phase reaches $-2\pi$ and transmission returns to 1. The pixel
grid need not hit every continuous resonance.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'fabry-perot', rows: 16, cols: 16,
  params: { reflectance: 0.5, ringRate: Math.PI / 4, phaseOffset: 0 }
})
const points = [[0, 0], [1, 1], [2, 0], [2, 2]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Transmission: real[i] }
}))
```

<!-- shared:definition -->
## Formula

For mirror **power** reflectance $0\le R\lt1$, the Airy transmission is

$$I(\delta)=\frac{A_0}{1+F\sin^2(\delta/2)}
=A_0\frac{(1-R)^2}{(1-R)^2+4R\sin^2(\delta/2)},\qquad
F=\frac{4R}{(1-R)^2}.$$

The implementation uses the second form. Preparing $(1-R)^2$ before reducing
numerical precision retains narrow resonances when $R$ is very close to one.
This preserves the same mathematical intensity law.

The generator uses a quadratic ring phase on the signal grid.

$$\delta(x,y)=\phi_0-\beta[(x-x_0)^2+(y-y_0)^2].$$

Coordinates and centers are in pixels. $\beta$ is in radians per pixel squared.
This approximates the angular dependence of a cavity’s round-trip phase. It is
an adjustable ring profile. Its parameters omit physical cavity length,
index, wavelength or an observation lens, so they do not calibrate a particular
etalon or simulate arbitrary cavity tilt.

## Limits and interpretation

- At resonance, $\delta=2\pi m$, the continuous intensity equals $A_0$.
- Halfway between resonances, $\delta=(2m+1)\pi$, it equals
  $A_0[(1-R)/(1+R)]^2$.
- At $R=0$, the intensity is constant at $A_0$. For small positive $R$,
  $I=A_0[1-2R+2R\cos\delta+O(R^2)]$. The modulation vanishes as $R$ approaches zero.
- With $\beta=0$, the whole image has the same phase and intensity.
- Reversing both $\beta$ and $\phi_0$ leaves intensity unchanged because the
  response is even in phase. Reversing only one does not generally do so.

$F$ is the *coefficient of finesse*. The finesse itself measures resonance spacing in units of linewidth. At high reflectance,
the resonance spacing divided by its full width at half maximum is approximately
$\mathcal{F}=\pi\sqrt{R}/(1-R)$. This approximation describes well-separated,
narrow peaks.
<!-- /shared -->

<!-- shared:reference -->
## References

[Johan Wevers, Physics Formulas: Fabry–Pérot interferometer](https://phys.libretexts.org/Bookshelves/Mathematical_Physics_and_Pedagogy/Physics_Formulas_%28Wevers%29/01%3A_Subjects/1.06%3A_Optics#The_Fabry-Perot_interferometer)
gives the Airy transmission law. The generator uses the lossless case.
[Konijnenberg, Adam and Urbach: Optical Resonator](https://phys.libretexts.org/Bookshelves/Optics/BSc_Optics_%28Konijnenberg_Adam_and_Urbach%29/07%3A_Lasers/7.03%3A_Optical_Resonator)
provides context for cavity resonance and free spectral range.
<!-- /shared -->

See the [Fabry–Pérot Fringes implementation](../src/signals/generators2d/optics/fabryPerot.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=fabry-perot) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:fabry-perot). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
