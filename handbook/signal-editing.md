# Defining a signal on a sample grid

<!-- Generated from Chirplet article metadata -->

## Summary

In Signal 1D and Signal 2D, the Edit view defines a signal and the grid on which Chirplet samples it. Indexing determines which sample or pixel has coordinate zero.

---

<!-- End generated reference -->

<!-- shared:example -->
## Where is the origin of a five-sample signal?

Compare the coordinates assigned to five stored values. One grid places zero at the first sample. The other places zero at the middle sample. The first column is the storage index in both cases.

| Index | From start | Centered |
| --- | --- | --- |
| 0 | 0 | -2 |
| 1 | 1 | -1 |
| 2 | 2 | 0 |
| 3 | 3 | 1 |
| 4 | 4 | 2 |

Subtracting 2 from each storage index gives the centered coordinates. A function evaluated at coordinate zero therefore contributes at index 2 on the centered grid and at index 0 on the other grid.
<!-- /shared -->

## Run the calculation

```js
import { generateIndices } from '@nuthatch/math/grid'

const start = generateIndices(5, false)
const centered = generateIndices(5, true)
console.table(start.map((value, Index) => ({
  Index, 'From start': value, Centered: centered[Index]
})))
```

The [grid calculation](../src/sampleDomain1D.js) subtracts the integer part of half the length when the grid is centered. For an even length of four, the resulting coordinates are −2, −1, 0 and 1.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=signal-editing) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#handbook:signal-editing). Definition last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
