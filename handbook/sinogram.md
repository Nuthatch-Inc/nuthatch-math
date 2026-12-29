# Sinogram

<!-- Generated from Chirplet article metadata -->

## Summary

A sinogram collects the Radon projections of an image. Each row shows a projection at one angle, and each column corresponds to a position along the detector.

---

<!-- End generated reference -->

<!-- shared:principle -->
A point at $(x_0,y_0)$ relative to the geometric center traces a
**sinusoidal curve** as the normal turns. Its position on the detector is

$$\rho(\phi)=x_0\cos\phi+y_0\sin\phi.$$
<!-- /shared -->

<!-- shared:example -->
## Why does a stationary point trace a curve?

Place a point three units to the right of the center and four units above it. At each angle, the detector position is the component of this displacement along the rotating normal. The two middle columns give the projections of the horizontal and vertical displacements.

| Degrees | From X | From Y | Position |
| --- | --- | --- | --- |
| 0 | 3.0000 | 0.0000 | 3.0000 |
| 45 | 2.1213 | 2.8284 | 4.9497 |
| 90 | 0.0000 | 4.0000 | 4.0000 |
| 135 | -2.1213 | 2.8284 | 0.7071 |

At 45° both components have the same sign, so the detector position is close to the distance of 5 from the center. At 135° the horizontal contribution is negative, so the two contributions nearly cancel. The point stays fixed in the image throughout the rotation.
<!-- /shared -->

## Run the calculation

```js
import { toCartesian } from '@nuthatch/math/complex'

const degrees = [0, 45, 90, 135]
const normals = toCartesian({
  magnitude: [1, 1, 1, 1], phase: degrees.map(d => d * Math.PI / 180)
})
console.table(degrees.map((Degrees, j) => {
  const x = 3 * normals.real[j], y = 4 * normals.imag[j]
  return { Degrees, 'From X': x, 'From Y': y, Position: x + y }
}))
```

This is a geometric prediction using [unit vectors](../src/complex.js). The [sampled Radon transform](../src/operations2d/unary/Radon2DOp.js) also has to assign a continuous position to a discrete detector grid.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=sinogram) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#handbook:sinogram). Equations last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
