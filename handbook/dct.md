# Discrete Cosine Transform

<!-- Generated from Chirplet article metadata -->

## Summary

The discrete cosine transform (DCT) describes a signal as a sum of cosine patterns. Each output value tells you how much of one pattern to use, including its sign. Chirplet uses the orthonormal DCT-II convention.

$$
C[k]=a_k\sum_{n=0}^{N-1} f[n]\cos\left(\frac{\pi(n+1/2)k}{N}\right)
$$

---

<!-- End generated reference -->

<!-- shared:principle -->
The sum numbers the input samples from left to right, starting at $n=0$.
Mode 0 has coefficient $\sqrt N$ times the mean. Mode $k$ fits $k$ half
cycles across the interval covered by the samples.

The weights are $a_0=1/\sqrt N$ and $a_k=\sqrt{2/N}$ for $k\gt0$. This scaling preserves the sum of squared magnitudes. The real and imaginary channels transform independently. No padding is needed for odd lengths.
<!-- /shared -->

<!-- shared:example -->
## Which cosine mode measures the mean?

Take four samples, each equal to 3. Mode 0 is constant. Every other cosine mode has as much positive weight as negative weight over these samples.

| Mode | Coefficient |
| --- | --- |
| 0 | 6.000000 |
| 1 | 0.000000 |
| 2 | 0.000000 |
| 3 | 0.000000 |

The coefficient of mode 0 equals the mean times $\sqrt{4}$, so it is 6. Its square is 36, the same as the sum of the squares of the four input samples.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [3, 3, 3, 3], zeroCentered: false }
const { real } = operate1D({ operation: 'dct', input })
console.table(Array.from(real, (Coefficient, Mode) => ({ Mode, Coefficient })))
```

The [discrete cosine transform](../src/signals/operations/unary/DCTOp.js) implements this operation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=dct) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:dct). Equations last checked by GPT-6.3 Astra Max on 2026-12-25. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
