# Walsh–Hadamard Transform

<!-- Generated from Chirplet article metadata -->

## Summary

The Walsh–Hadamard transform measures how closely a signal matches patterns of plus and minus signs. With the same ordering, the transform is its own inverse.

```math
\begin{gathered}
c[k]=\frac{1}{\sqrt{N}}\sum_{n=0}^{N-1} s_k[n]\,f[n]\\ s_k[n]\in\{-1,+1\}
\end{gathered}
```

## Parameters

- **Order** — Sequency sorts rows by the number of sign changes. Hadamard keeps the recursive block order.

---

<!-- End generated reference -->

<!-- shared:example -->
## Where does a pattern with two sign changes appear?

The samples $[1,-1,-1,1]$ change sign twice. Compare them with the four Walsh patterns in order of increasing number of sign changes.

| Sign changes | Coefficient |
| --- | --- |
| 0 | 0.000000 |
| 1 | 0.000000 |
| 2 | 2.000000 |
| 3 | 0.000000 |

The pattern with two sign changes matches at every sample. Its four products add to 4 and the unitary normalization divides by 2. The other three patterns each match twice and disagree twice, so their coefficients vanish.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'
import { prepareWalsh } from '@nuthatch/math/walsh'

await prepareWalsh()

const input = { real: [1, -1, -1, 1], zeroCentered: false }
const { real } = operate1D({ operation: 'walsh-hadamard', input })
console.table(Array.from(real, (Coefficient, k) => ({ 'Sign changes': k, Coefficient })))
```

In Node.js, [prepareWalsh](../src/walsh.node.js) loads the WebAssembly module before the [Walsh transform](../src/signals/operations/unary/WalshHadamardOp.js) runs.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=walsh-hadamard) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:walsh-hadamard). Equations last checked by GPT-6.3 Astra Max on 2026-12-25. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
