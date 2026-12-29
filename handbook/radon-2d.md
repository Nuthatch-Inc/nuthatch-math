# Radon Transform

<!-- Generated from Chirplet article metadata -->

## Summary

A Radon projection adds up the image values along parallel lines. Each row of the sinogram shows a projection taken from a different angle.

```math
\mathcal{R}\{f\}(p,\phi)=\int_{-\infty}^{+\infty}f(p\cos\phi-s\sin\phi,\;p\sin\phi+s\cos\phi)\,ds
```

## Parameters

- **Angles** ($N_\phi$) — Choose 1 to 720 equally spaced directions over a half-turn. One angle gives 0°, where the lines run vertically.
- **Circular Mask** ($\text{mask}$) — Integrate only inside the centered circle of radius min(width,height)/2.
- **Interpolation** ($\text{interp}$) — Bilinear or nearest-neighbor reconstruction between image samples.

## Properties

- The transform is **linear** and acts independently on the real and imaginary parts.
- Each **line integral** has units of image amplitude times distance in sample units.
- Each **column** represents a detector position. Each **row** represents a projection angle.
- The **Fourier slice theorem** identifies the continuous Fourier transform of a projection with a radial slice through the image's 2D Fourier transform.

---

<!-- End generated reference -->

<!-- shared:example -->
## Which projection reveals the width of a vertical stripe?

Draw a vertical stripe one pixel wide through the center of a 3 × 3 image. Give each pixel in the stripe value 1. Take line integrals through the pixel centers at unit spacing, using a constant value inside each pixel. At 0° the lines run vertically, and at 90° they run horizontally.

| Position | 0 degrees | 90 degrees |
| --- | --- | --- |
| -1 | 0 | 1 |
| 0 | 3 | 1 |
| 1 | 0 | 1 |

At 0° only the central line hits the stripe and it runs through three bright pixels. The three horizontal lines each cross one bright pixel. Both projections sum to 3, but only the first tells us that the stripe is one pixel wide.
<!-- /shared -->

## Run the calculation

```js
import { generate2D } from '@nuthatch/math/generate2d'

const points = [-1, 0, 1].map(centerY => generate2D({
  type: 'delta2d', rows: 3, cols: 3, zeroCentered: true,
  params: { amplitude: 1, centerX: 0, centerY }
}).real)
const pixel = (x, y) => points.reduce((sum, p) => sum + p[(1 - y) * 3 + 1 + x], 0)
const axis = [-1, 0, 1]
console.table(axis.map(Position => ({
  Position,
  '0 degrees': axis.reduce((s, y) => s + pixel(Position, y), 0),
  '90 degrees': axis.reduce((s, x) => s + pixel(x, Position), 0)
})))
```

This reference uses [point sources](delta2d.md) to check two directions at chosen detector positions. The [WebGL Radon operator](../src/operations2d/unary/Radon2DOp.js) samples its own detector grid and also handles oblique rays.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=radon-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:radon). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
