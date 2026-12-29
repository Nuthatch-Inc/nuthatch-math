# 2D Inverse FFT

<!-- Generated from Chirplet article metadata -->

## Summary

Combines a 2D grid of complex Fourier coefficients to reconstruct an image.

```math
f(x,y) = \frac{1}{\sqrt{MN}} \sum_{u=0}^{M-1} \sum_{v=0}^{N-1} F(u,v)\,e^{+\mathrm{i} 2\pi\left(\frac{ux}{M} + \frac{vy}{N}\right)}
```

## Parameters

- **Normalization** ($d$) — Divisor for the inverse sum. MN is the number of columns times the number of rows.

## Properties

- You can invert the transform one direction at a time. Apply the inverse transform to each row, then to each column of the result.
- **Linearity**: $`\mathcal{F}^{-1}\{aF + bG\} = a\mathcal{F}^{-1}\{F\} + b\mathcal{F}^{-1}\{G\}`$.
- **Perfect reconstruction**: $`\mathcal{F}^{-1}\{\mathcal{F}\{f\}\} = f`$ when forward and inverse normalization conventions are consistent.
- **Parseval's theorem**: $\sum|f(x,y)|^2 = \sum|F(u,v)|^2$ for a unitary forward/inverse pair.
- **Shift theorem**: Multiplying $F$ by $e^{-\mathrm{i}2\pi(ux_0/M + vy_0/N)}$ gives $f(x-x_0,y-y_0)$ (a circular shift).

---

<!-- End generated reference -->

<!-- shared:example -->
## How do two frequency bins reconstruct a pattern of stripes?

In a 2 × 4 spectrum place a coefficient of 1 at horizontal bins 1 and 3 of row 0. Set every other coefficient to zero. The two frequencies form a conjugate pair, and both have zero vertical frequency.

| Column | Top row | Bottom row |
| --- | --- | --- |
| 0 | 0.707107 | 0.707107 |
| 1 | 0.000000 | 0.000000 |
| 2 | -0.707107 | -0.707107 |
| 3 | 0.000000 | 0.000000 |

The two complex exponentials sum to $2\cos(\pi x/2)$ at column $x$. Dividing by $\sqrt{8}$ gives the values in the table. Since the rows are identical, each column has a constant value from top to bottom.
<!-- /shared -->

## Run the calculation

```js
import { computeFFT2D } from '@nuthatch/math'

const { real } = computeFFT2D({
  rows: 2, cols: 4, real: [0, 1, 0, 1, 0, 0, 0, 0], inverse: true, normalization: 'rootN'
})
console.table([0, 1, 2, 3].map(Column => ({
  Column, 'Top row': real[Column], 'Bottom row': real[4 + Column]
})))
```

The [array inverse Fourier transform](../src/engine.js) places zero frequency at the upper left in this example.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=ifft-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:ifft). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-29.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
