# Imported Data in 2D Signals

<!-- Generated from Chirplet article metadata -->

## Summary

Signal 2D can use a column of measurements as one factor in a separable image. The two factors describe how the image varies with X and Y or with radius and angle.

$$
f(x,y)=U(x)V(y)
$$

---

<!-- End generated reference -->

<!-- shared:example -->
## What does one negative row factor do?

Take a horizontal profile with values 1, 2 and 4. Multiply that profile by 3 for the top row of an image and by −1 for the bottom row. The two rows have the same relative variation across the columns, with opposite signs.

| Column | Top | Bottom |
| --- | --- | --- |
| 0 | 3 | -1 |
| 1 | 6 | -2 |
| 2 | 12 | -4 |

Every column has the same ratio between its two entries. That is a way to recognize a single separable term when neither row contains zeros. Adding another term can change the ratio from one column to the next.
<!-- /shared -->

## Run the calculation

```js
import { compose2D } from '@nuthatch/math/generate2d'

const rows = 2, cols = 3
const x = { rows, cols, real: [1, 2, 4, 1, 2, 4] }
const y = { rows, cols, real: [3, 3, 3, -1, -1, -1] }
const { real } = compose2D({ expression: [x, '*', y] })
console.table([0, 1, 2].map(c => ({ Column: c, Top: real[c], Bottom: real[cols + c] })))
```

The example repeats each list across the grid before calling [compose2D](../src/generate2d.js). The factor values already occupy the desired grid positions, so no interpolation is needed.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=data2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#handbook:data2d). Definition last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
