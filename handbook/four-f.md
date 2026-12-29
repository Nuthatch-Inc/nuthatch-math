# 4f Spatial Filtering

<!-- Generated from Chirplet article metadata -->

## Summary

A normalized two-forward-transform model of a two-lens processor, with a disk lowpass or highpass filter and image inversion.

```math
U_{\text{out}}=\frac{1}{N}\mathcal{F}\{\mathcal{F}\{U_{\text{in}}\}M\}
```

## Parameters

- **Filter** ($M$) — none, lowpass disk, or highpass (one minus disk).
- **Filter Radius (bins)** ($R$) — Finite nonnegative disk radius in Fourier-bin units, centered at the zero-frequency bin. Fractional radii are allowed.

---

<!-- End generated reference -->

<!-- shared:example -->
## Why does an open 4f system form an inverted image?

Use a 4 × 4 grid with its origin at row 2, column 2. Put a single unit point one pixel to the right of the origin. Let every frequency pass through the pupil. Compare the input and output along the central row.

| x | Input | Output |
| --- | --- | --- |
| -1 | 0 | 1.000000 |
| 0 | 0 | 0.000000 |
| 1 | 1 | 0.000000 |

The first lens takes a Fourier transform, and so does the second. Applying the forward transform twice reflects both coordinates through the origin. After normalization by the number of pixels, the point has moved from $x=1$ to $x=-1$ without changing amplitude.
<!-- /shared -->

## Run the calculation

```js
import { fourFSystem } from '@nuthatch/math/imaging'

const object = new Float64Array(16)
object[2 * 4 + 3] = 1
const { real } = fourFSystem(object, new Float64Array(16), 4, 4)
console.table([-1, 0, 1].map(x => ({
  x, Input: object[10 + x], Output: real[10 + x]
})))
```

See the [two-lens propagation routine](../src/signals/optics2d/fourFSystem.js) for the calculation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=four-f) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:four-f). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
