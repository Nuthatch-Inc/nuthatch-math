# 2D FFT

<!-- Generated from Chirplet article metadata -->

## Summary

Measures the strength and phase of repeating spatial patterns on a sampled grid.

```math
F(u,v) = \frac{1}{\sqrt{MN}} \sum_{x=0}^{M-1} \sum_{y=0}^{N-1} f(x,y)\,e^{-\mathrm{i} 2\pi\left(\frac{ux}{M} + \frac{vy}{N}\right)}
```

## Parameters

- **Normalization** ($d$) — Divisor for the forward sum. MN is the number of columns times the number of rows.

## Properties

- You can compute the transform one direction at a time. Transform each row, then each column of the result.
- **Linearity**: $`\mathcal{F}\{af + bg\} = a\mathcal{F}\{f\} + b\mathcal{F}\{g\}`$.
- **Parseval's theorem**: $\sum|f(x,y)|^2 = \sum|F(u,v)|^2$ with the default unitary normalization.
- **Convolution theorem**: $`\mathcal{F}\{f * g\} = \sqrt{MN} F \cdot G`$ for raw circular convolution with the default unitary transform.
- A circular shift by $(x_0,y_0)$ along the coordinate axes multiplies $F$ by $e^{-\mathrm{i}2\pi(ux_0/M + vy_0/N)}$.

---

<!-- End generated reference -->

<!-- shared:example -->
## How does a checkerboard differ from a uniform image in frequency space?

Use a 2 × 2 checkerboard with a value of 1 in the upper left and lower right pixels and 0 in the other two pixels. Start both coordinates at the upper left and divide the Fourier sum by the square root of the pixel count.

| Horizontal bin | Vertical bin | Real | Imaginary |
| --- | --- | --- | --- |
| 0 | 0 | 1.000000 | 0.000000 |
| 1 | 0 | 0.000000 | 0.000000 |
| 0 | 1 | 0.000000 | 0.000000 |
| 1 | 1 | 1.000000 | 0.000000 |

The zero-frequency coefficient is the sum of the two bright pixels divided by 2. At bin $(1,1)$ the signs alternate along both axes, and both bright pixels have positive weight. A uniform image with the same mean would keep the first coefficient and lose the second.
<!-- /shared -->

## Run the calculation

```js
import { computeFFT2D } from '@nuthatch/math'

const { real, imag } = computeFFT2D({
  rows: 2, cols: 2, real: [1, 0, 0, 1], normalization: 'rootN'
})
console.table(Array.from(real, (Real, i) => ({
  'Horizontal bin': i % 2, 'Vertical bin': Math.floor(i / 2), Real, Imaginary: imag[i]
})))
```

The [array Fourier transform](../src/engine.js) uses row-major order, so adjacent entries in a row differ in horizontal frequency.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=fft-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for illustrations by GPT-6.3 Astra Max on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:fft). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-29.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
