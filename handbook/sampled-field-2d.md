# Sampled 2D Data

<!-- Generated from Chirplet article metadata -->

## Summary

Sampled 2D Data represents an image or a complex field as a grid of values. Each entry in an imported matrix corresponds to one pixel.

---

<!-- End generated reference -->

<!-- shared:example -->
## Which sample starts the second row?

A grid with three columns stores three readings before the next row begins. Number the rows and columns from zero, beginning at the top left. The first row contains 2, 4 and 6. The second contains 8, 10 and 12.

| Index | Row | Column | Value |
| --- | --- | --- | --- |
| 0 | 0 | 0 | 2 |
| 2 | 0 | 2 | 6 |
| 3 | 1 | 0 | 8 |
| 5 | 1 | 2 | 12 |

The array index is the row number times the number of columns, plus the column number. Index 3 is the start of row 1. Changing the physical origin of the coordinates does not rearrange these stored values.
<!-- /shared -->

## Run the calculation

```js
import { readSampledField2D } from '@nuthatch/math/generate2d'

const samples = Float32Array.of(2, 4, 6, 8, 10, 12)
const field = readSampledField2D({ real: {
  dimensionX: 3, dimensionY: 2,
  float32: Buffer.from(samples.buffer).toString('base64')
} })
console.table([0, 2, 3, 5].map(i => ({
  Index: i, Row: Math.floor(i / field.cols), Column: i % field.cols, Value: field.real[i]
})))
```

The [sampled field reader](../src/generate2d.js) takes one descriptor per channel. The Node.js example encodes a real channel in memory. A complex field also needs an imaginary channel of the same dimensions.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=sampled-field-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:sampled-field-2d). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
