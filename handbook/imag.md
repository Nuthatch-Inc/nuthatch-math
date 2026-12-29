# The imaginary part of a complex signal

<!-- Generated from Chirplet article metadata -->

## Summary

Imaginary Part extracts the imaginary component of each sample or pixel and returns it as a real value.

```math
\text{Im}(f[x]) = f_{\text{im}}[x] = \frac{f[x] - f^*[x]}{2\mathrm{i}}
```

## Properties

- **Real output**: Result is real (the imaginary component extracted as real values).
- **Zero for real signals**: If $f$ is real, $\text{Im}(f) = 0$.
- **Linear**: $`\text{Im}(af + bg) = a\,\text{Im}(f) + b\,\text{Im}(g)`$ for real $a, b$.
- **Extraction formula**: $`\text{Im}(f) = (f - f^*)/(2\mathrm{i})`$.

---

<!-- End generated reference -->

The imaginary part is the vertical coordinate of a point in the complex
plane. Projecting onto this axis gives one signed real number per sample.

<!-- shared:definition -->
## Mathematical Definition

Write $f[x]=f_{\text{re}}[x]+\mathrm{i} f_{\text{im}}[x]$. Keep the vertical coordinate.

$$
\text{Im}(f[x]) = f_{\text{im}}[x]
$$

Subtract the complex conjugate $`f^*`$ to cancel the real parts.

```math
\text{Im}(f) = \frac{f - f^*}{2\mathrm{i}}
```

## Relationship to Sine

For real amplitude $A$ and real phase $\phi$, the imaginary part of a complex exponential is a sine.

$$
\text{Im}(A \cdot e^{\mathrm{i}\phi}) = A \sin(\phi)
$$
<!-- /shared -->

<!-- shared:example -->
## What does the vertical coordinate do during one turn?

Take four equally spaced points on a circle of radius 2. Start at $2\mathrm{i}$
and move counterclockwise. The first point has index 0. The middle
columns give the input coordinates and the last column gives the projection.

| Sample | Horizontal | Vertical | Output |
| --- | --- | --- | --- |
| 0 | 0 | 2 | 2 |
| 1 | -2 | 0 | 0 |
| 2 | 0 | -2 | -2 |
| 3 | 2 | 0 | 0 |

The arrow begins at the top of the circle. Its height reaches zero
on the left, falls to $-2$ at the bottom and returns to zero on the
right. These are the values of $2\sin\phi$ starting at $\phi=\pi/2$.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [0, -2, 0, 2], imag: [2, 0, -2, 0] }
const { real } = operate1D({ operation: 'imag', input })
console.table(Array.from(real, (value, n) => ({
  Sample: n, Horizontal: input.real[n], Vertical: input.imag[n], Output: value
})))
```

<!-- shared:spectrum -->
## Fourier Transform

Let $F$ be the Fourier transform of $f$. Conjugation reverses frequency and conjugates each coefficient.

```math
\mathcal{F}\{\text{Im}(f)\} = \frac{F[\xi] - F^*[-\xi]}{2\mathrm{i}}
```
<!-- /shared -->

## Check the result

Subtract the conjugate of the third sample from the sample itself.
The difference is $-4\mathrm{i}$. Dividing by $2\mathrm{i}$ gives the
real number $-2$. The output stores that number in its real channel.

See the [implementation](../src/signals/operations/unary/ImagPartOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=imag) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Imag)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:imag). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D operators, Imag)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:imag). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
