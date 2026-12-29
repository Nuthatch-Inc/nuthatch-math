# Detector Noise Power Spectrum

<!-- Generated from Chirplet article metadata -->

## Summary

The noise power spectrum shows how noise in a uniformly illuminated detector image is distributed across spatial frequencies. A peak can reveal a repeating pattern in the noise.

```math
\mathrm{NPS}=\frac{A_{\mathrm{pix}}}{N}|\mathcal{F}\{I-\bar I\}|^2
```

## Parameters

- **Pixel Pitch** ($p$) — Enter the square root of pixel area in your chosen length unit.

---

<!-- End generated reference -->

<!-- shared:example -->
## Can two noise patterns have the same variance but different spectra?

Use two 2 × 2 arrays with unit pixel pitch. In the first array both rows read $[1,-1]$. In the second, the top row is $[1,1]$ and the bottom row is $[-1,-1]$. Both arrays have mean zero and variance 1. Compare their noise power at the two axial Nyquist frequencies.

| Pattern | Horizontal Nyquist | Vertical Nyquist | Mean NPS |
| --- | --- | --- | --- |
| 1 | 4.000000 | 0.000000 | 1.000000 |
| 2 | 0.000000 | 4.000000 | 1.000000 |

In each array the four terms add with the same sign at one frequency. Squaring that sum and dividing by four pixels gives 4. The mean over all four bins agrees in both arrays, while the location of the peak identifies the direction in which the noise varies.
<!-- /shared -->

## Run the calculation

```js
import { computeNPS } from '@nuthatch/math/imaging'

const fields = [[1, -1, 1, -1], [1, 1, -1, -1]]
console.table(fields.map((field, i) => {
  const { nps, mean } = computeNPS(Float64Array.from(field), 2, 2, { pixelPitch: 1 })
  return { Pattern: i + 1, 'Horizontal Nyquist': nps[2], 'Vertical Nyquist': nps[1], 'Mean NPS': mean }
}))
```

The [noise power calculation](../src/signals/optics2d/detectorNPS.js) centers the spectrum. For a 2 × 2 array the zero-frequency bin is at row 1, column 1.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=detector-nps) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:detector-nps). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
