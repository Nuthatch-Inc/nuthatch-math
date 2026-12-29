# Coherent / Incoherent Imaging

<!-- Generated from Chirplet article metadata -->

## Summary

This operation models imaging through a circular pupil. In coherent imaging, complex fields add before the detector measures intensity. In incoherent imaging, intensities add directly.

```math
I_g = |h * U_f|^2 \quad\text{(coherent)} \qquad I_g = h_I * I_f \quad\text{(incoherent)},\quad h_I=\frac{|h|^2}{\sum |h|^2}
```

## Parameters

- **Mode** ($\text{mode}$) — Coherent: filter the complex field, then take squared magnitude. Incoherent: filter real object intensity with a unit-sum intensity PSF.
- **Pupil Radius (bins)** ($R$) — Finite nonnegative radius in Fourier bins. Fractional radii are accepted; the circular boundary is included.

## Properties

- Coherent imaging is linear in the field before intensity detection.
- Incoherent imaging is linear in intensity.
- A fully open pupil preserves the field or intensity before detection.
- Both modes return a real image; convolution is periodic.

---

<!-- End generated reference -->

<!-- shared:example -->
## What happens to two equal fields with opposite signs?

Use a pupil that transmits only zero frequency. In the coherent case the two rows of the object field both read $[1,-1]$. For the incoherent case use the corresponding intensities, so both rows read $[1,1]$. Compare the detected intensity at each pixel in the first row.

| Column | Coherent | Incoherent |
| --- | --- | --- |
| 0 | 0.000000 | 1.000000 |
| 1 | 0.000000 | 1.000000 |

The coherent system first averages the field. Its positive and negative values cancel, so the detected intensity is zero. The incoherent system averages intensities, which are all 1. The two fields have the same brightness at the object but produce different images because phase affects their coherent sum.
<!-- /shared -->

## Run the calculation

```js
import { circularImage } from '@nuthatch/math/imaging'

const field = Float64Array.of(1, -1, 1, -1)
const intensity = field.map(value => value ** 2)
const a = circularImage(field, new Float64Array(4), 2, 2, { mode: 'coherent', pupilRadius: 0 })
const b = circularImage(intensity, null, 2, 2, { mode: 'incoherent', pupilRadius: 0 })
console.table([0, 1].map(Column => ({ Column, Coherent: a[Column], Incoherent: b[Column] })))
```

See the [circular-pupil image formation routine](../src/signals/optics2d/circularImaging.js) for the calculation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=image-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:image-2d). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
