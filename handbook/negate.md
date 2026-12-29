# Negating a complex signal

<!-- Generated from Chirplet article metadata -->

## Summary

Negation reverses the signs of both the real and imaginary parts of each sample or pixel.

$$
-f[x] = (-1) \cdot f[x]
$$

## Properties

- **Involution**: Negating twice returns the original: $-(-f) = f$.
- **Linear**: $-(af + bg) = -af - bg$.
- **Preserves magnitude**: $|-f[x]| = |f[x]|$.
- **Shifts phase by π**: for nonzero samples, $\arg(-f) = \arg(f) + \pi$ modulo $2\pi$.

---

<!-- End generated reference -->

Adding a signal to its negative cancels the signal sample by sample.
Negation changes both signs while keeping each sample in place.

<!-- shared:definition -->
## Mathematical Definition

$$
(-f)[x] = -f[x] = -f_{\text{re}}[x] - \mathrm{i} \cdot f_{\text{im}}[x]
$$

Both real and imaginary parts are negated.

## Fourier Transform

```math
\mathcal{F}\{-f\} = -F
```

Negation in time corresponds to negation in frequency.

## Geometric Interpretation

In the complex plane, negation rotates each sample by 180° about the origin.

$$
-f = f \cdot e^{\mathrm{i}\pi}
$$
<!-- /shared -->

<!-- shared:example -->
## What happens to the length of a complex sample?

Negate $3+4\mathrm{i}$, $-2\mathrm{i}$ and zero. Measure the distance
of each output from the origin.

| Sample | Real | Imaginary | Length |
| --- | --- | --- | --- |
| 0 | -3 | -4 | 5 |
| 1 | 0 | 2 | 2 |
| 2 | 0 | 0 | 0 |

The first arrow now ends at $(-3,-4)$. Its length is still
$\sqrt{9+16}=5$. The zero sample stays at the origin and has no phase.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [3, 0, 0], imag: [4, -2, 0] }
const { real, imag } = operate1D({ operation: 'negate', input })
console.table(Array.from(real, (value, n) => ({
  Sample: n, Real: value, Imaginary: imag[n], Length: Math.hypot(value, imag[n])
})))
```

## Check the result

Negate the output again to recover each input. Conjugating the original
signal would change only the imaginary signs and give $3-4\mathrm{i}$ for
the first sample. See [Complex conjugation](conjugate.md).

See the [implementation](../src/signals/operations/unary/NegateOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=negate) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Negate)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:negate). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D operators, Negate)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:negate). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
