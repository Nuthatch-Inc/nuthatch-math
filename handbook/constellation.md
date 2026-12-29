# Constellation Diagram

<!-- Generated from Chirplet article metadata -->

## Summary

Points mode can display a subset of a 2D signal on the complex plane. Density mode counts every pixel whose real and imaginary parts are both finite.

---

<!-- End generated reference -->

<!-- shared:example -->
## Can several pixels appear as one point?

Four pixels have complex values with real parts 1, −1, 1 and 1. Their imaginary parts are all zero. Counting positions on the complex plane gives two occupied locations.

| Real | Imaginary | Pixels |
| --- | --- | --- |
| 1 | 0 | 3 |
| -1 | 0 | 1 |

Each pixel has magnitude 1. Three of the pixels land at exactly the same point. The two distinct positions show which values occur, and their counts show how common each value is. The counts alone cannot recover the positions of the pixels in the image.
<!-- /shared -->

## Run the calculation

```js
import { compose2D } from '@nuthatch/math/generate2d'

const input = { rows: 2, cols: 2, real: [1, -1, 1, 1] }
const field = compose2D({ expression: [input] })
console.table([1, -1].map(Real => ({
  Real, Imaginary: 0, Pixels: field.real.filter(x => x === Real).length
})))
```

The [2D field interface](../src/generate2d.js) stores a value for every pixel. Exact equality works for this two-level field. For continuously varying data, a density plot counts points in small regions of the complex plane.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=constellation) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-26, for readability by GPT-6.1 Terra High on 2026-12-26, for illustrations by GPT-6.3 Astra Max on 2026-12-25, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#handbook:constellation). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
