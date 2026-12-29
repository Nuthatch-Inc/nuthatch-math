# 2D Hilbert Transform

<!-- Generated from Chirplet article metadata -->

## Summary

Directional half-plane Hilbert transform with an optional analytic-signal output.

```math
\hat H_2 f=\mathcal F_2^{-1}\{-\mathrm{i} s(u,v)F(u,v)\}
```

## Parameters

- **Analytic Signal** ($analytic$) — Return f + i·Ĥ₂f, the analytic signal.

## Properties

- **Directional convention**: A y-first half-plane selects positive and negative frequencies.
- **Endpoints**: Only fully self-conjugate bins are zeroed in ordinary mode.
- **Analytic mode**: Doubles the selected positive half-plane and retains self-conjugate bins.

---

<!-- End generated reference -->

<!-- shared:principle -->
## Discrete Half-Plane Rule

Write the frequency coordinates in unshifted DFT order, $u=0,\ldots,N_x-1$ and $v=0,\ldots,N_y-1$. Positive vertical frequency follows the signal's increasing y direction, upward with **Math** axes and downward with **Image** axes. A coordinate is **self-conjugate** when it is zero or, for an even axis length, the Nyquist index $N/2$.

1. If both coordinates are self-conjugate, set $s(u,v)=0$.
2. If y is not self-conjugate, use $s=+1$ for $0\lt v\lt N_y/2$ and $s=-1$ otherwise.
3. If only y is self-conjugate, use the horizontal frequency. Set $s=+1$ for $0\lt u\lt N_x/2$ and $s=-1$ otherwise.

Then compute

```math
\hat H_2 f=\mathcal F_2^{-1}\{-\mathrm{i} s(u,v)F(u,v)\}.
```

This pairs each non-self-conjugate bin with its opposite, giving them opposite signs. An even-by-even image has four zeroed bins. They are DC and the three other combinations of DC and Nyquist coordinates. The remaining bins on the Nyquist row and column keep their magnitudes. Odd axes have no Nyquist bin.
<!-- /shared -->

<!-- shared:example -->
## What happens to an image whose rows are identical?

Repeat the row $[1,0,-1,0]$ four times. This is a single cosine along the horizontal axis. All the vertical frequency is at zero, so the sign in the half-plane rule depends on horizontal frequency.

| Column | Input | Output |
| --- | --- | --- |
| 0 | 1 | 0.000000 |
| 1 | 0 | 1.000000 |
| 2 | -1 | 0.000000 |
| 3 | 0 | -1.000000 |

Each output row is a sine wave. A rule that simply discarded the entire row at zero vertical frequency would give an all-zero image and erase this pattern.
<!-- /shared -->

## Run the calculation

```js
import { computeFFT2D } from '@nuthatch/math'

const row = [1, 0, -1, 0]
const size = { rows: 4, cols: 4 }
const f = computeFFT2D({ ...size, real: [...row, ...row, ...row, ...row] })
const signs = [0, 1, 0, -1]
const real = f.imag.map((v, i) => v * signs[i % 4])
const imag = f.real.map((v, i) => -v * signs[i % 4])
const out = computeFFT2D({ ...size, real, imag, inverse: true })
console.table(row.map((Input, Column) => ({ Column, Input, Output: out.real[Column] })))
```

The example applies the horizontal sign rule using the [array FFT](../src/engine.js). That shortcut applies here because every row is identical. The [WebGL operator](../src/operations2d/unary/Hilbert2DOp.js) uses the full half-plane rule for general images.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=hilbert-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-26, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:hilbert). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
