# Detector Sampling / Pixel MTF

<!-- Generated from Chirplet article metadata -->

## Summary

Detector Sampling models how a detector records an already sampled image. The model can include the pixel aperture, quantization and Gaussian read noise.

```math
g=Q_B\!\left(\mathcal F^{-1}\!\left[H_{\mathrm{pix}}\,\mathcal F(\operatorname{Re}f)\right]\right)+\sigma Z
```

## Parameters

- **Pixel Pitch (m)** ($p$) — Positive physical spacing in metres; the existing grid is retained.
- **Active Width / Pitch** ($\eta$) — Linear active-width fraction from 0 to 1. The active area fraction is its square.
- **Apply Pixel Aperture** — Apply the periodic pixel-aperture frequency response; switch off to bypass filtering.
- **Bit Depth** ($B$) — Integer 0–24; zero bypasses quantization.
- **Read Noise** ($\sigma$) — Nonnegative Gaussian standard deviation in the current output units.
- **Noise Seed** ($s$) — Unsigned 32-bit integer seed, including zero, for reproducible read noise.

---

<!-- End generated reference -->

<!-- shared:example -->
## How much contrast survives averaging across one pixel?

Take a detector with square pixels that collect light across their full width. Vary the irradiance sinusoidally along the horizontal axis and keep it constant vertically. Measure frequency in cycles per pixel pitch.

| Cycles per pixel | Contrast fraction |
| --- | --- |
| 0 | 1.000000 |
| 0.25 | 0.900316 |
| 0.5 | 0.636620 |
| 1 | 0.000000 |

Pixel averaging leaves a uniform field unchanged. At the Nyquist frequency, half a cycle per pixel, the contrast fraction is $2/\pi$. At one cycle per pixel each aperture averages a complete period, so the sinusoidal variation disappears. This last value describes the aperture response beyond the unaliased sampling range.
<!-- /shared -->

## Run the calculation

```js
import { pixelMTF } from '@nuthatch/math/imaging'

const frequencies = [0, 0.25, 0.5, 1]
const response = pixelMTF(frequencies, [0], 1)
console.table(frequencies.map((f, i) => ({
  'Cycles per pixel': f, 'Contrast fraction': Math.abs(response[i])
})))
```

See the [detector aperture response](../src/signals/optics2d/detector.js) for the calculation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=detector-sample-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:detector-sample). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
