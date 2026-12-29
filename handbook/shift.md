# Circular Shift

<!-- Generated from Chirplet article metadata -->

## Summary

Circular Shift translates a signal by a whole or fractional number of samples. A feature that moves past one end of the signal reappears at the other.

```math
\begin{gathered}
G[k]=F[k]\,e^{-\mathrm{i} 2\pi k\tau/N}\\ -N/2 \le k \lt N/2
\end{gathered}
```

## Parameters

- **Shift Amount** ($\tau$) — Enter a delay in samples. Positive values move the signal right and negative values move it left.

## Properties

- A shift of $N$ samples brings an $N$-sample signal back to its starting position.
- Two successive shifts by $a$ and $b$ give the same result as a single shift by $a+b$.
- Shifting by $\tau$ and then by $-\tau$ recovers the original when you keep both complex channels.
- Shift preserves the total energy $\sum_n |f[n]|^2$.

---

<!-- End generated reference -->

<!-- shared:principle -->
For an integer delay $\tau$, Shift copies the real and imaginary parts
together. With array positions $n=0,\ldots,N-1$, the output is

$$
g[n]=f[(n-\tau)\bmod N].
$$
<!-- /shared -->

<!-- shared:example -->
## Where does the last sample go after a one-sample delay?

Delay the four samples $[1,2,3,4]$ by one position. The periodic extension places the last sample immediately before the first sample.

| Index | Original | Delayed |
| --- | --- | --- |
| 0 | 1 | 4 |
| 1 | 2 | 1 |
| 2 | 3 | 2 |
| 3 | 4 | 3 |

At output index 0 the operation reads input index $-1$, which wraps to index 3. The value 4 reappears at the beginning, and every input value occurs once in the output.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [1, 2, 3, 4], zeroCentered: false }
const { real } = operate1D({ operation: 'shift', input, params: { shift: 1 } })
console.table(input.real.map((Original, Index) => ({ Index, Original, Delayed: real[Index] })))
```

The [shift operator](../src/signals/operations/unary/ShiftOp.js) implements this operation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=shift) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:shift). Equations last checked by GPT-6.3 Astra Max on 2026-12-27. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
