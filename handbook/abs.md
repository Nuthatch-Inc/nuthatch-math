# Absolute values of complex components

<!-- Generated from Chirplet article metadata -->

## Summary

Absolute Value takes the absolute values of the real and imaginary parts separately. Both output components are nonnegative.

$$
\text{abs}(f[x]) = |f_{\text{re}}[x]| + \mathrm{i} \cdot |f_{\text{im}}[x]|
$$

## Properties

- **Non-negative components**: Real and imaginary parts are each nonnegative. Complex numbers themselves are not ordered.
- **Idempotent**: Applying this component-wise operation twice gives the same result.
- **Not linear**: $`\operatorname{abs}_c(f + g) \neq \operatorname{abs}_c(f) + \operatorname{abs}_c(g)`$ in general.
- **Harmonics**: Componentwise rectification can introduce new frequencies.

---

<!-- End generated reference -->

The `abs` operation rectifies each component separately. Reflecting
negative coordinates into the first quadrant preserves the distance from
the origin but can change the direction of a complex sample.

<!-- shared:definition -->
## Mathematical Definition

Use this rule for each real or imaginary component $x$.

```math
|x| = \begin{cases}
x & \text{if } x \geq 0 \\ -x & \text{if } x < 0
\end{cases}
```

For a complex signal, combine the two nonnegative results.

$$
\text{abs}(f) = |f_{\text{re}}| + \mathrm{i} \cdot |f_{\text{im}}|
$$
<!-- /shared -->

<!-- shared:example -->
## Which signs can you recover after rectification?

Try all four combinations of real part $\pm2$ and imaginary part $\pm1$. The table lists both input components and both output components.

| Real | Imaginary | Output real | Output imaginary |
| --- | --- | --- | --- |
| 2 | 1 | 2 | 1 |
| 2 | -1 | 2 | 1 |
| -2 | 1 | 2 | 1 |
| -2 | -1 | 2 | 1 |

All four inputs map to $2+\mathrm{i}$, so neither sign can be
recovered from that result alone. Each input and output has magnitude
$\sqrt{5}$.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [2, 2, -2, -2], imag: [1, -1, 1, -1] }
const { real, imag } = operate1D({ operation: 'abs', input })
console.table(Array.from(real, (value, n) => ({
  Real: input.real[n], Imaginary: input.imag[n],
  'Output real': value, 'Output imaginary': imag[n]
})))
```

## Check the result

Applying `abs` again leaves each component unchanged. For the usual
complex modulus, [Magnitude](magnitude.md) gives a single real value
$\sqrt{5}$ at all four positions.

See the [implementation](../src/signals/operations/unary/AbsoluteValueOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=abs) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Abs)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:abs). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D operators, Abs)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:abs). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
