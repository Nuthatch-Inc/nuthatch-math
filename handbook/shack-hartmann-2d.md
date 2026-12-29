# Shack-Hartmann Sensing

<!-- Generated from Chirplet article metadata -->

## Summary

A Shack-Hartmann sensor measures wavefront slopes from the displacements of spots formed by an array of small lenses. Chirplet reconstructs the optical path difference in metres relative to its mean.

$$
W=\mathcal S_{h_x,h_y}[(p/f_l)d_x,(p/f_l)d_y],\quad\sum_{\mathrm{lenslets}} W=0
$$

---

<!-- End generated reference -->

<!-- shared:example -->
## How does a spot displacement become a wavefront slope?

A lenslet has focal length 10 mm, and the camera pixels are 5 micrometers apart. Compare three horizontal displacements of a spot from its reference position. Keep the vertical displacement at zero.

| Pixels | Displacement in micrometers | Horizontal slope |
| --- | --- | --- |
| 0 | 0 | 0.000000 |
| 1 | 5 | 0.000500 |
| 2 | 10 | 0.001000 |

A one-pixel displacement represents 5 micrometers in the focal plane. Dividing by the focal length of 10,000 micrometers gives a slope of 0.0005. The displacement determines a local slope. Adding a constant height to the entire wavefront would leave all the measured slopes unchanged.
<!-- /shared -->

## Run the calculation

```js
import { slopesFromCentroids } from '@nuthatch/math/imaging'

const pixels = Float64Array.of(0, 1, 2)
const { sx } = slopesFromCentroids(pixels, new Float64Array(3), 0.01, 5e-6)
console.table(Array.from(pixels, (Pixels, i) => ({
  Pixels, 'Displacement in micrometers': 5 * Pixels, 'Horizontal slope': sx[i]
})))
```

The [Shack–Hartmann routines](../src/signals/optics2d/shackHartmann.js) measure spot centers, convert displacements into slopes and reconstruct a wavefront. The example isolates the calibration of measured displacements.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=shack-hartmann-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:shack-hartmann-2d). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
