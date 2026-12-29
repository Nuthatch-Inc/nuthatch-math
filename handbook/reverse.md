# Reverse (Time/Space Flip)

<!-- Generated from Chirplet article metadata -->

## Summary

Reverse reflects a signal about coordinate zero. Each sample moves from its original coordinate to the negative of that coordinate, wrapping around the ends of the signal.

$$
f_{\text{rev}}[x] = f[-x]
$$

## Properties

- **Involution**: Reversing twice returns the original: $(f[-x])[-x] = f[x]$.
- **Even signals unchanged**: If $f[x] = f[-x]$, reversal has no effect.
- **Odd signals negated**: If $f[x] = -f[-x]$, reversal equals negation.
- **Energy preserved**: Reorders samples without changing the sum of their squared magnitudes.

---

<!-- End generated reference -->

<!-- shared:example -->
## Which samples stay in place during reversal?

Give the four samples distinct values so that each one is easy to track. Use index 0 as the origin and reflect the indices around it on a periodic grid.

| Index | Original | Reversed |
| --- | --- | --- |
| 0 | 1 | 1 |
| 1 | 2 | 4 |
| 2 | 3 | 3 |
| 3 | 4 | 2 |

Index 0 is fixed. Index 2 also stays in place because $-2$ and $2$ refer to the same position modulo 4. Indices 1 and 3 exchange values. Reversing the order of a list from end to end would move all four samples.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [1, 2, 3, 4], zeroCentered: false }
const { real } = operate1D({ operation: 'reverse', input })
console.table(input.real.map((Original, Index) => ({ Index, Original, Reversed: real[Index] })))
```

The [reversal operator](../src/signals/operations/unary/ReverseOp.js) implements this operation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=reverse) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-26, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:reverse). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
