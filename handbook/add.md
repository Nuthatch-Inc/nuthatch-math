# Adding sampled signals

<!-- Generated from Chirplet article metadata -->

## Summary

Addition sums the input values at each sample or pixel. The alignment of the inputs determines which values are paired.

$$
(f + g)[x] = f[x] + g[x]
$$

## Properties

- **Commutative**: $f + g = g + f$. You can add the signals in either order.
- **Associative**: $(f + g) + h = f + (g + h)$. You can group the terms either way.
- **Identity element**: $f + 0 = f$. Adding zero preserves the signal.
- **Inverse element**: $f + (-f) = 0$. A signal and its negative cancel.
- **Linear**: Addition is the foundation of linear superposition.

---

<!-- End generated reference -->

Two waves reach a detector. Their complex amplitudes add at each point.
Whether the measured intensity rises or falls depends on the waves’ phases.

<!-- shared:definition -->
## Mathematical Definition

At any position $x$, the sum combines the two values at $x$.

$$
(f + g)[x] = f[x] + g[x]
$$

For a pair of signals with $N$ samples, use the same index in each array.

$$
(f + g)[n] = f[n] + g[n], \quad n = 0, 1, \ldots, N-1
$$

## Two-Dimensional Signals

For two images, pair pixels with matching coordinates.

$$
h[x,y] = f[x,y] + g[x,y].
$$
<!-- /shared -->

<!-- shared:complex -->
## Complex Signals

Add the real parts and the imaginary parts separately.

$$
(f + g) = (f_{\text{re}} + g_{\text{re}}) + \mathrm{i}(f_{\text{im}} + g_{\text{im}})
$$
<!-- /shared -->

<!-- shared:example -->
## Where do two waves cancel?

Take the first amplitude to be $1+\mathrm{i}$ at three positions. The
second wave takes the values $1+\mathrm{i}$, $-1+\mathrm{i}$ and
$-1-\mathrm{i}$. Each wave alone has intensity $1^2+1^2=2$ in units
where intensity equals squared magnitude.

| Sample | Real | Imaginary | Intensity |
| --- | --- | --- | --- |
| 0 | 2 | 2 | 8 |
| 1 | 0 | 2 | 4 |
| 2 | 0 | 0 | 0 |

At sample 0 the waves reinforce each other. Doubling the amplitude
quadruples the intensity. At sample 1 only the real parts cancel.
At sample 2 the arrows point in opposite directions and their sum vanishes.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [1, 1, 1], imag: [1, 1, 1] }
const secondInput = { real: [1, -1, -1], imag: [1, 1, -1] }
const { real, imag } = operate1D({ operation: 'add', input, secondInput })
console.table(Array.from(real, (value, n) => ({
  Sample: n, Real: value, Imaginary: imag[n],
  Intensity: value ** 2 + imag[n] ** 2
})))
```

<!-- shared:spectrum -->
## Fourier Transform

The Fourier transform distributes over addition.

```math
\mathcal{F}\{f + g\} = \mathcal{F}\{f\} + \mathcal{F}\{g\}
```

The spectrum of the sum equals the sum of the spectra.

These identities describe exact arithmetic. Floating-point addition rounds its
results, so regrouping a sum can change its last digits or lose small terms.
Values outside the numerical range can overflow. Add applies no amplitude
clipping or automatic normalization.
<!-- /shared -->

## Check the result

The three intensities average to 4 even though none of the individual
waves changes strength. Swap the inputs to check that every result stays
the same. Supply equally long arrays with matching `zeroCentered` settings.
The operation pairs entries in array order.

See the [implementation](../src/signals/operations/binary/PlusOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=add) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Add)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:binary:add). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

[Documentation of code correctness (2D operators, Add)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:binary:add). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
