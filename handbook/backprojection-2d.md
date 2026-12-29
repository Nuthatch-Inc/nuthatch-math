# Backprojection

<!-- Generated from Chirplet article metadata -->

## Summary

Backprojection reconstructs an image from its Radon projections by spreading each measurement along the line where it was taken. A ramp filter reduces the blurring that occurs when the projections are added together.

$$
\mathcal{B}q(x,y)=\frac{\pi}{M}\sum_{m=0}^{M-1}q_m(x\cos\theta_m+y\sin\theta_m)
$$

## Parameters

- **Filter** — Ramp weights spatial frequencies before reconstruction. None spreads the original detector readings back along their lines.

---

<!-- End generated reference -->

<!-- shared:example -->
## Why does an unfiltered reconstruction spread light away from a point?

Consider a small model with two perpendicular projections and three detectors per projection. Each projection reads $[0,1,0]$. On a 3 × 3 image, the detector spacing is $\sqrt{3^2+3^2}/3=\sqrt{2}$. At each pixel, interpolate one reading at $x$ and another at $y$, add them and multiply by the angular step $\pi/2$.

| x | y | Reconstruction |
| --- | --- | --- |
| 0 | 0 | 3.141593 |
| 1 | 0 | 2.030872 |
| 1 | 1 | 0.920151 |

Each projection contributes 1 at the center. One pixel to the right, the vertical projection contributes $1-1/\sqrt{2}$ and the other still contributes 1. The response extends along both measurement directions. These two views alone cannot isolate the original point.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const { real: reading } = operate1D({
  operation: 'transform', input: { real: [0, 1, 0], zeroCentered: true },
  params: { center: 0, width: Math.SQRT2, interpolation: 'linear', fillMode: 'zero' }
})
console.table([[0, 0], [1, 0], [1, 1]].map(([x, y]) => ({
  x, y, Reconstruction: (reading[1 + x] + reading[1 + y]) * Math.PI / 2
})))
```

The example uses [linear interpolation](../src/signals/operations/unary/TransformOp.js) to reproduce the two unfiltered views by hand. The [backprojection operator](../src/operations2d/unary/Backprojection2DOp.js) uses WebGL to combine all the views in a sinogram.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=backprojection-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:backprojection). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
