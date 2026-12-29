# Squared magnitude and discrete energy

<!-- Generated from Chirplet article metadata -->

## Summary

Squared Magnitude gives the sum of the squares of the real and imaginary parts of each sample or pixel. The result is real and nonnegative.

```math
|f[x]|^2 = f[x] \cdot f^*[x] = f_{\text{re}}^2[x] + f_{\text{im}}^2[x]
```

## Properties

- **Always non-negative**: $|f|^2 \geq 0$.
- **Always real**: Even for complex input.
- Whether the squared magnitude gives power directly depends on the units of the signal. For an optical field, intensity is proportional to the squared magnitude of the field.
- The energy of a discrete signal is the sum of the squared magnitudes of its samples, $E = \sum |f[n]|^2$.

---

<!-- End generated reference -->

A complex sample contributes its squared length to the discrete energy.
The star in $`f^*`$ denotes complex conjugation.

<!-- shared:definition -->
## Mathematical Definition

```math
|f[x]|^2 = f[x] \cdot f^*[x] = f_{\text{re}}^2[x] + f_{\text{im}}^2[x]
```
<!-- /shared -->

<!-- shared:example -->
## How much does each sample contribute to the energy?

For samples $2-\mathrm{i}$, $-2+\mathrm{i}$ and $3\mathrm{i}$, square
each coordinate and add. The last column accumulates the energy in sample
order.

| Sample | Squared | Energy |
| --- | --- | --- |
| 0 | 5 | 5 |
| 1 | 5 | 10 |
| 2 | 9 | 19 |

The first two samples cancel when added, yet each contributes
$2^2+1^2=5$ units of energy. The third adds 9. The total is 19.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [2, -2, 0], imag: [-1, 1, 3] }
const { real } = operate1D({ operation: 'squaredMagnitude', input })
let energy = 0
console.table(Array.from(real, (value, n) => {
  energy += value
  return { Sample: n, Squared: value, Energy: energy }
}))
```

<!-- shared:parseval -->
## Parseval's Theorem

For an **unnormalized forward DFT**, Parseval’s identity relates the sample energy to the spectral sum.

$$
\sum_n |f[n]|^2 = \frac{1}{N} \sum_k |F[k]|^2
$$

With a unitary FFT (divide by $\sqrt{N}$), the factor $1/N$
is absent. The two sums are equal. With a forward FFT divided by $N$, multiply
the spectral sum by $N$ to recover the input energy.
<!-- /shared -->

## Check the result

For the first sample, $(2-\mathrm{i})(2+\mathrm{i})=5$ whereas
$(2-\mathrm{i})^2=3-4\mathrm{i}$. Use [Square](square.md) for the latter.
Squared magnitude operates directly on the supplied samples. To use
Parseval’s identity, transform those samples before squaring their
spectral magnitudes.

See the [implementation](../src/signals/operations/unary/SquaredMagnitudeOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=squaredMagnitude) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Squared Magnitude)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:squaredMagnitude). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

[Documentation of code correctness (2D operators, Squared Magnitude)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:squaredMagnitude). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
