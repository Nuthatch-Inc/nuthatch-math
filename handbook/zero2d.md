# Zero 2D

<!-- Generated from Chirplet article metadata -->

## Summary

Constant zero function; produces zero amplitude everywhere

$$
f(x, y) = 0
$$

---

<!-- End generated reference -->

<!-- shared:example -->
## What happens when you add or multiply a field by zero?

Start with one row of a horizontal ramp. Compare adding a zero image
to the ramp with multiplying the ramp by that image, sample by sample.

| Column | Ramp | Sum | Product |
| --- | --- | --- | --- |
| 0 | -1 | -1 | 0 |
| 1 | 0 | 0 | 0 |
| 2 | 1 | 1 | 0 |

Adding zero preserves every value, including the negative one.
Multiplication by zero removes the entire ramp. The two results agree
where the ramp itself crosses zero. These operations pair samples
at corresponding locations on equal grids.
<!-- /shared -->

## Run the example

The origin of the three-column image is in column 1.

```js
import { generate2D, compose2D } from '@nuthatch/math/generate2d'

const grid = { rows: 1, cols: 3 }
const zero = generate2D({ ...grid, type: 'zero2d' })
const ramp = generate2D({
  ...grid, type: 'gradient2d', params: { width: 2, minAmplitude: -1, maxAmplitude: 1 }
})
const sum = compose2D({ expression: [ramp, '+', zero] })
const product = compose2D({ expression: [ramp, '*', zero] })
console.table([0, 1, 2].map(Column => ({
  Column, Ramp: ramp.real[Column], Sum: sum.real[Column], Product: product.real[Column]
})))
```

<!-- shared:definition -->
## Formula

$$
f(x, y) = 0
$$

The zero function returns constant zero amplitude at all points in the 2D domain.
Its support is empty, its energy is zero, and its phase is mathematically
undefined. This does not mean that its coordinate domain is empty.

## Key Properties

The zero function is the **additive identity** for signal addition.
It has no parameters and its minimum and maximum both equal zero.

### Volume

The volume (integral over all space) is zero.

```math
\iint_{-\infty}^{+\infty} f(x, y) \, dx\,dy = 0
```

## Fourier Transform

The 2D Fourier transform of the zero function is also zero.

```math
\mathcal{F}\{0\} = 0
```
<!-- /shared -->

See the [Zero 2D implementation](../src/signals/generators2d/impulses.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=zero2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:zero2d). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
