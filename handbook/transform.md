# Transform

<!-- Generated from Chirplet article metadata -->

## Summary

Transform shifts, stretches or compresses a signal on its existing sample grid. Interpolation estimates values between samples, and the fill mode determines what happens beyond the ends of the signal.

```math
\begin{gathered}
u=(x-x_0)/b_0\\ g(x)=A_0 f(u)
\end{gathered}
```

## Parameters

- **Amplitude** ($A_0$) — Multiply each interpolated value by this factor.
- **Center** ($x_0$) — Move right by a positive amount or left by a negative amount, in samples.
- **Width** ($b_0$) — Above 1 stretches the signal. Below 1 compresses it. The minimum is 0.01.
- **Fill Mode** — Extend the record before interpolation.
- **Interpolation** — Estimate values between samples. Lanczos 8 uses a windowed sinc.

---

<!-- End generated reference -->

<!-- shared:example -->
## What does a half-sample delay do to an impulse?

Put a single unit impulse at index 1 and delay the signal by half a sample. Use linear interpolation with zero outside the array. Each output value is the average of the two input values on either side of the requested position.

| Index | Original | Delayed |
| --- | --- | --- |
| 0 | 0 | 0.000000 |
| 1 | 1 | 0.500000 |
| 2 | 0 | 0.500000 |
| 3 | 0 | 0.000000 |

The two nonzero samples have a common midpoint at index 1.5. Their sum is still 1, but the sum of their squares has fallen from 1 to 1/2. Linear interpolation can reduce energy even when the requested change is only a translation.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [0, 1, 0, 0], zeroCentered: false }
const { real } = operate1D({ operation: 'transform', input, params: { center: 0.5, width: 1, interpolation: 'linear', fillMode: 'zero' } })
console.table(input.real.map((Original, Index) => ({ Index, Original, Delayed: real[Index] })))
```

The [coordinate transform](../src/signals/operations/unary/TransformOp.js) implements this operation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=transform) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-26, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:transform). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
