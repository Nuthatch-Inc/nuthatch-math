# Polychromatic PSF

<!-- Generated from Chirplet article metadata -->

## Summary

A polychromatic point spread function describes the image of a point source that emits several wavelengths. Chirplet combines the diffraction patterns at those wavelengths according to the source spectrum.

```math
\mathrm{PSF}_{\mathrm{poly}}=Q/\sum Q,\quad Q=\sum_k w_k s_k^{-2}\mathcal{B}[p_k](x/s_k,y/s_k)
```

## Parameters

- **Band Min (m)** ($\lambda_{\min}$) — Shortest sampled wavelength.
- **Band Max (m)** ($\lambda_{\max}$) — Longest sampled wavelength.
- **Samples** ($K$) — 1 to 256 evenly spaced wavelengths. One sample uses the midpoint.
- **Spectral balance** ($b$) — From −1 to 1. Negative values favor short wavelengths. Positive values favor long wavelengths.
- **Use imaginary input as optical path difference (nm)** ($W$) — Read the imaginary samples as a path map in nanometers. With this off, every path difference is zero.
- **Measure rings** ($r$) — Show ring measurements of the output. The PSF samples stay the same.

---

<!-- End generated reference -->

<!-- shared:example -->
## How does a second wavelength change the height of the central peak?

Fill a 4 × 4 pupil with unit amplitude and use zero optical path difference. On this discrete grid the monochromatic response at the reference wavelength of 400 nm occupies just the central pixel. Add an 800 nm component with three times the weight. Use the 400 nm grid to compare the two responses.

| Distance along center row | 400 nm alone | Mixture |
| --- | --- | --- |
| 0 | 1.000000 | 0.437500 |
| 1 | 0.000000 | 0.093750 |

Doubling the wavelength doubles the length scale. After linear interpolation along both axes and normalization, the wider response has weight $1/4$ at the center and $1/8$ at each axial neighbor. The mixed peak is $(1/4)\cdot1+(3/4)\cdot(1/4)=7/16$. The wider response spreads energy over neighboring pixels even though the pupil phase is flat.
<!-- /shared -->

## Run the calculation

```js
import { polychromaticPSF } from '@nuthatch/math/imaging'

const amplitude = new Float64Array(16).fill(1)
const pathDifference = new Float64Array(16)
function spread(wavelengths, weights) {
  return polychromaticPSF(amplitude, pathDifference, 4, 4, {
    wavelengths, weights, referenceWavelength: 400e-9
  }).psf
}
const blue = spread([400e-9], [1])
const both = spread([400e-9, 800e-9], [1, 3])
console.table([0, 1].map(d => ({
  'Distance along center row': d, '400 nm alone': blue[10 + d], Mixture: both[10 + d]
})))
```

See the [wavelength resampling and intensity sum](../src/signals/optics2d/polychromaticPSF.js) for the calculation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=polychromatic-psf) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:polychromatic-psf). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
