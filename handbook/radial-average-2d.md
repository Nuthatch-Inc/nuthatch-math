# Radial / Azimuthal Average

<!-- Generated from Chirplet article metadata -->

## Summary

Radial averaging groups pixels into rings one pixel wide around a chosen center. Each pixel takes the mean value of the selected channel in its ring.

$$
f_{\mathrm{rad}}(x,y)=\frac{1}{|B_{b(x,y)}|}\sum_{q\in B_{b(x,y)}}s(q)
$$

## Parameters

- **Channel** ($s$) — Choose Magnitude, Real, Imaginary or Intensity. Intensity squares each magnitude before averaging.
- **Center** ($c$) — Choose Image midpoint or Indexed origin (circular).

---

<!-- End generated reference -->

<!-- shared:example -->
## Which pixels contribute to the first two radial bins?

Place a value of 4 at the center of a 3 × 3 array. Give its four nearest neighbors value 2 and its four diagonal neighbors value 1. Group pixels by distance from the center into bins of width one pixel. Report the midpoint of each bin.

| Bin midpoint | Pixels | Mean |
| --- | --- | --- |
| 0.5 | 1 | 4.000000 |
| 1.5 | 8 | 1.500000 |

Only the center lies in the interval $0\leq r\lt1$. The next bin includes the four neighbors at distance 1 and all four corners at distance $\sqrt{2}$. Their average is $(4\cdot2+4\cdot1)/8=1.5$. The midpoint 1.5 labels the interval even though no sample has exactly that radius.
<!-- /shared -->

## Run the calculation

```js
import { radialAverage } from '@nuthatch/math/imaging'

const image = Float64Array.of(1, 2, 1, 2, 4, 2, 1, 2, 1)
const { radii, counts, profile } = radialAverage(image, 3, 3, { centerX: 1, centerY: 1 })
console.table(Array.from(radii, (r, i) => ({
  'Bin midpoint': r, Pixels: counts[i], Mean: profile[i]
})))
```

See the [radial bins and averages](../src/signals/optics2d/radialAverage.js) for the calculation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=radial-average-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:radial-average-2d). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
