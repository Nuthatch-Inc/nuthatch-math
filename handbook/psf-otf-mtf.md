# PSF / OTF / MTF

<!-- Generated from Chirplet article metadata -->

## Summary

The point spread function (PSF) describes the image of a point source. The optical transfer function (OTF) describes changes in contrast and phase at each spatial frequency. The modulation transfer function (MTF) is the magnitude of the OTF. It gives the fraction of contrast preserved.

```math
h = \frac{|\mathcal{F}\{P\}|^2}{\sum |\mathcal{F}\{P\}|^2}, \qquad \mathrm{OTF} = \mathcal{F}\{h\}, \qquad \mathrm{MTF} = |\mathrm{OTF}|
```

## Parameters

- **Pupil** ($P$) — The complex pupil $`P = A\,e^{\mathrm{i} \phi}`$ combining aperture amplitude $A$ and phase $\phi$ in radians.
- **Output** ($\text{display}$) — Which derived quantity to produce: psf, otf, or mtf.
- **Measure rings** ($r$) — Average PSF samples in rings one pixel wide or MTF samples in rings one frequency bin wide.

## Properties

- **PSF**: nonnegative intensity samples normalized to sum to one for a nonzero pupil.
- **OTF**: Fourier transform of the normalized intensity PSF, with unit DC; it may be complex.
- **MTF**: magnitude of the OTF, between zero and one up to numerical rounding.
- **Pupil phase**: radians; optical path difference must first be multiplied by $2\pi/\lambda$.

---

<!-- End generated reference -->

<!-- shared:example -->
## What happens when the pupil transmits just one sample?

Start with a 4 × 4 pupil and let only the center sample transmit light. The Fourier amplitude of that single point has constant magnitude. Compare the central row of the normalized intensity point spread function (PSF) with the central row of the modulation transfer function (MTF). Their axes represent position and spatial frequency, respectively.

| Offset from center | PSF | MTF |
| --- | --- | --- |
| -2 | 0.062500 | 0.000000 |
| -1 | 0.062500 | 0.000000 |
| 0 | 0.062500 | 1.000000 |
| 1 | 0.062500 | 0.000000 |

The normalized intensity is spread equally over 16 pixels. Fourier transforming a constant intensity gives a nonzero value only at zero frequency. This system passes the mean brightness and removes every spatial variation on the grid.
<!-- /shared -->

## Run the calculation

```js
import { pupilToPsfOtfMtf } from '@nuthatch/math/imaging'

const pupil = new Float64Array(16)
pupil[10] = 1
const { psf, mtf } = pupilToPsfOtfMtf({ rows: 4, cols: 4, real: pupil })
console.table([-2, -1, 0, 1].map(offset => ({
  'Offset from center': offset, PSF: psf[10 + offset], MTF: mtf[10 + offset]
})))
```

The [pupil response calculation](../src/engine.js) returns the PSF, complex optical transfer function and MTF together.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=psf-otf-mtf) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:psf-otf-mtf). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
