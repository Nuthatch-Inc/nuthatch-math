# 2D Walsh–Hadamard Transform

<!-- Generated from Chirplet article metadata -->

## Summary

The 2D Walsh–Hadamard transform measures how closely an image matches patterns of plus and minus signs along its rows and columns. Each coefficient gives the strength of one pattern in the image.

```math
\begin{gathered}
C=W_y\,F\,W_x^{\mathsf T}\\ W_x[u,x]=s_u[x]/\sqrt{N_x}\\ W_y[v,y]=s_v[y]/\sqrt{N_y}
\end{gathered}
```

## Parameters

- **Order** — Use increasing sign changes or recursive block order on both axes.

---

<!-- End generated reference -->

<!-- shared:example -->
## Which mask detects a checkerboard?

Use the two rows $[1,0]$ and $[0,1]$ as a 2 × 2 image. The two Walsh patterns on each axis are $[1,1]$ and $[1,-1]$. Index each by its number of sign changes. Transform the rows and then the columns.

| Horizontal changes | Vertical changes | Coefficient |
| --- | --- | --- |
| 0 | 0 | 1.000000 |
| 1 | 0 | 0.000000 |
| 0 | 1 | 0.000000 |
| 1 | 1 | 1.000000 |

The all-positive mask measures the sum of the two bright pixels divided by 2. The checkerboard mask also gives both bright pixels a positive sign. A mask that changes sign on just one axis places those pixels under opposite signs, so their contributions cancel.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'
import { prepareWalsh } from '@nuthatch/math/walsh'

await prepareWalsh()
function transform(real) {
  return operate1D({ operation: 'walsh-hadamard', input: { real, zeroCentered: false } }).real
}
const rows = [[1, 0], [0, 1]].map(transform)
const columns = [0, 1].map(u => transform(rows.map(row => row[u])))
console.table([0, 1, 2, 3].map(i => ({
  'Horizontal changes': i % 2, 'Vertical changes': Math.floor(i / 2),
  Coefficient: columns[i % 2][Math.floor(i / 2)]
})))
```

The calculation uses the [1D Walsh transform](walsh-hadamard.md) along both axes. It provides an independent reference for the [WebGL implementation](../src/operations2d/unary/WalshHadamard2DOp.js).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=walsh-hadamard-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:walsh-hadamard). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
