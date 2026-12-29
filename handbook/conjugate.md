# Complex conjugation

<!-- Generated from Chirplet article metadata -->

## Summary

Complex conjugation reverses the sign of the imaginary part of each sample or pixel. On the complex plane, this reflects the point across the real axis.

```math
f^*[x] = f_{\text{re}}[x] - \mathrm{i} \cdot f_{\text{im}}[x]
```

## Properties

- **Involution**: $`(f^*)^* = f`$; conjugating twice returns the original.
- **Preserves magnitude**: $`|f^*| = |f|`$.
- **Negates phase**: for nonzero samples, $`\arg(f^*) = -\arg(f)`$ modulo $2\pi$.
- **Real signals unchanged**: If $f$ is real, then $`f^* = f`$.
- **Distributive**: $`(f + g)^* = f^* + g^*`$ and $`(f \cdot g)^* = f^* \cdot g^*`$.

---

<!-- End generated reference -->

A reflection across the real axis leaves a complex sample’s distance
from zero unchanged. Its angle changes sign, up to a whole turn.

<!-- shared:definition -->
## Mathematical Definition

Write $f[x]=f_{\text{re}}[x]+\mathrm{i} f_{\text{im}}[x]$. Reverse the sign of the imaginary part.

```math
f^*[x] = f_{\text{re}}[x] - \mathrm{i} \cdot f_{\text{im}}[x]
```

In polar form write $f[x]=A e^{\mathrm{i}\phi}$ with $A\geq0$. Conjugation reverses the angle.

```math
f^*[x] = A \cdot e^{-\mathrm{i}\phi}
```

## Key Identity

The product of a number and its conjugate gives the squared magnitude.

```math
f \cdot f^* = |f|^2
```

This is always real and non-negative.
<!-- /shared -->

<!-- shared:example -->
## Which samples stay fixed under conjugation?

Reflect $2+3\mathrm{i}$, $-2$, and $-3\mathrm{i}$ across the real
axis. The table gives the coordinates of each reflected sample.

| Sample | Real | Imaginary |
| --- | --- | --- |
| 0 | 2 | -3 |
| 1 | -2 | 0 |
| 2 | 0 | 3 |

The middle sample lies on the mirror line. It stays at $-2$. Check
the first sample by multiplying the original by its reflection.
The imaginary terms cancel, leaving $2^2+3^2=13$.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [2, -2, 0], imag: [3, 0, -3] }
const { real, imag } = operate1D({ operation: 'conjugate', input })
console.table(Array.from(real, (value, n) => ({
  Sample: n, Real: value, Imaginary: imag[n]
})))
```

<!-- shared:spectrum -->
## Fourier Transform of Conjugate

```math
\mathcal{F}\{f^*[x]\} = F^*[-\xi]
```

The transform of the conjugate is the conjugate of the reversed spectrum.

## Role in Correlation

In correlation, conjugate the second signal so that the product measures a phase difference.

```math
(f \star g)[x] = \int f[\alpha] \cdot g^*[\alpha - x] \, d\alpha
```

This makes correlation sensitive to phase relationships.
<!-- /shared -->

## Check the result

Conjugating twice gives back each original sample. For a finite
Fourier transform with bin zero first, the frequency opposite bin $k$
has index $(-k)\bmod N$. This leaves bin zero fixed.

See the [implementation](../src/signals/operations/unary/ConjugateOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=conjugate) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Conjugate)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:conjugate). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D operators, Conjugate)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:conjugate). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
