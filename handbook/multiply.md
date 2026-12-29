# Multiplying samples point by point

<!-- Generated from Chirplet article metadata -->

## Summary

Multiplication takes the product of the two input values at each sample or pixel. Common uses include masking an image and modulating a signal.

$$
(f \cdot g)[x] = f[x] \cdot g[x]
$$

## Properties

- **Commutative**: $f \cdot g = g \cdot f$. You can multiply the signals in either order.
- **Associative**: $(f \cdot g) \cdot h = f \cdot (g \cdot h)$. You can group the factors either way.
- **Identity element**: $f \cdot 1 = f$. Multiplying by one preserves the signal.
- **Multiplying by zero**: $f \cdot 0 = 0$ for every finite value of $f$.
- **Distributive**: $f \cdot (g + h) = f \cdot g + f \cdot h$.

---

<!-- End generated reference -->

A mask can suppress a signal at selected positions. A complex mask can
also rotate the phase of the signal that passes through.

<!-- shared:definition -->
## Mathematical Definition

At any position $x$, the product combines the two values at $x$.

$$
(f \cdot g)[x] = f[x] \cdot g[x]
$$

For a pair of signals with $N$ samples, use the same index in each array.

$$
(f \cdot g)[n] = f[n] \cdot g[n], \quad n = 0, 1, \ldots, N-1
$$

## Two-Dimensional Signals

For two images, pair pixels with matching coordinates.

$$
h[x,y] = f[x,y] \cdot g[x,y].
$$
<!-- /shared -->

<!-- shared:complex -->
## Complex Signals

Expand the product, using $\mathrm{i}^2=-1$ to combine the real terms.

$$
f \cdot g = (f_{\text{re}} g_{\text{re}} - f_{\text{im}} g_{\text{im}}) + \mathrm{i}(f_{\text{re}} g_{\text{im}} + f_{\text{im}} g_{\text{re}})
$$
<!-- /shared -->

<!-- shared:example -->
## Can a mask turn a wave without dimming it?

Apply the three mask values $1$, $\mathrm{i}$ and $0$ to three copies
of $2-\mathrm{i}$. Read the last column as squared magnitude.

| Sample | Real | Imaginary | Intensity |
| --- | --- | --- | --- |
| 0 | 2 | -1 | 5 |
| 1 | 1 | 2 | 5 |
| 2 | 0 | 0 | 0 |

At sample 1, $\mathrm{i}(2-\mathrm{i})=1+2\mathrm{i}$. Both arrows have
length $\sqrt{5}$. The mask turns the arrow a quarter turn without
changing its length. At sample 2 the mask blocks the wave completely.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [2, 2, 2], imag: [-1, -1, -1] }
const secondInput = { real: [1, 0, 0], imag: [0, 1, 0] }
const { real, imag } = operate1D({ operation: 'multiply', input, secondInput })
console.table(Array.from(real, (value, n) => ({
  Sample: n, Real: value, Imaginary: imag[n],
  Intensity: value ** 2 + imag[n] ** 2
})))
```

<!-- shared:spectrum -->
## Fourier Transform Duality

For the continuous transform defined using $e^{-2\pi\mathrm{i} x\xi}$,
pointwise multiplication becomes convolution in frequency.

```math
\mathcal{F}\{f \cdot g\} = \mathcal{F}\{f\} * \mathcal{F}\{g\}
```

This is the dual of the convolution theorem.

For an $N$-sample FFT, the corresponding convolution is **circular**, and its
scale depends on normalization. If the forward FFT divides its sum by $d$, then

```math
\operatorname{FFT}_d(fg)[k]
=\frac{d}{N}\sum_{m=0}^{N-1} F_d[m]G_d[(k-m)\bmod N].
```

The factor is $1/N$ for no normalization, $1/\sqrt{N}$ for symmetric
normalization, and 1 when the forward FFT divides by $N$. This formula uses
zero-indexed frequency bins. For centered spectra, rotate both arrays so
the zero-frequency bin comes first. Keep every bin and wrap the bins
that move past the start of the array to the other end. After the
calculation, shift the result back for a centered display.
In two dimensions, replace $N$ by the total sample count and sum over both
frequency indices.
<!-- /shared -->

## Check the result

Each intensity is the input intensity times the squared magnitude of
the corresponding mask entry. Both arrays need the same length and origin.
There is no summation over neighboring entries.

See the [implementation](../src/signals/operations/binary/TimesOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=multiply) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Multiply)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:binary:multiply). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

[Documentation of code correctness (2D operators, Multiply)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:binary:multiply). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
