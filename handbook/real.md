# The real part of a complex signal

<!-- Generated from Chirplet article metadata -->

## Summary

Real Part extracts the real component of each sample or pixel and discards the imaginary component.

```math
\text{Re}(f[x]) = f_{\text{re}}[x] = \frac{f[x] + f^*[x]}{2}
```

## Properties

- **Real output**: Result is always purely real.
- **Idempotent on real signals**: If $f$ is real, $\text{Re}(f) = f$.
- **Linear**: $`\text{Re}(af + bg) = a\,\text{Re}(f) + b\,\text{Re}(g)`$ for real $a, b$.
- **Extraction formula**: $`\text{Re}(f) = (f + f^*)/2`$.

---

<!-- End generated reference -->

The real part is the horizontal coordinate of a point in the complex
plane. Projecting onto this axis gives one signed real number per sample.

<!-- shared:definition -->
## Mathematical Definition

Write $f[x]=f_{\text{re}}[x]+\mathrm{i} f_{\text{im}}[x]$. Keep the horizontal coordinate.

$$
\text{Re}(f[x]) = f_{\text{re}}[x]
$$

Add the complex conjugate $`f^*`$ to cancel the imaginary parts.

```math
\text{Re}(f) = \frac{f + f^*}{2}
```

## Relationship to Cosine

For real amplitude $A$ and real phase $\phi$, the real part of a complex exponential is a cosine.

$$
\text{Re}(A \cdot e^{\mathrm{i}\phi}) = A \cos(\phi)
$$
<!-- /shared -->

<!-- shared:example -->
## What does the horizontal coordinate do during one turn?

Take four equally spaced points on a circle of radius 2. Start at $2$
and move counterclockwise. The first point has index 0. The middle
columns give the input coordinates and the last column gives the projection.

| Sample | Horizontal | Vertical | Output |
| --- | --- | --- | --- |
| 0 | 2 | 0 | 2 |
| 1 | 0 | 2 | 0 |
| 2 | -2 | 0 | -2 |
| 3 | 0 | -2 | 0 |

At the top and bottom of the circle the horizontal coordinate vanishes.
The opposite points on the real axis give 2 and $-2$. These are the
four values of $2\cos\phi$ at successive quarter turns.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [2, 0, -2, 0], imag: [0, 2, 0, -2] }
const { real } = operate1D({ operation: 'real', input })
console.table(Array.from(real, (value, n) => ({
  Sample: n, Horizontal: input.real[n], Vertical: input.imag[n], Output: value
})))
```

<!-- shared:spectrum -->
## Fourier Transform

Let $F$ be the Fourier transform of $f$. Conjugation reverses frequency and conjugates each coefficient.

```math
\mathcal{F}\{\text{Re}(f)\} = \frac{F[\xi] + F^*[-\xi]}{2}
```

The transform is Hermitian if the signal is real.
<!-- /shared -->

## Check the result

Averaging each sample with its conjugate gives the same four numbers.
The projection discards the sign and size of the vertical coordinate. The
two purely imaginary samples therefore give identical results.

See the [implementation](../src/signals/operations/unary/RealPartOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=real) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Real)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:real). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D operators, Real)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:real). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
