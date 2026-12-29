# Subtracting a reference signal

<!-- Generated from Chirplet article metadata -->

## Summary

Subtraction gives the difference between two inputs at each sample or pixel. Reversing the order of the inputs reverses the sign of the result.

$$
(f - g)[x] = f[x] - g[x]
$$

## Properties

- **Not commutative**: $f - g \neq g - f$ in general. The order of the inputs matters.
- **Anti-commutative**: $f - g = -(g - f)$. Swapping the inputs reverses the sign.
- **Identity on right**: $f - 0 = f$. Subtracting zero preserves the signal.
- **Cancellation**: $f - f = 0$. Subtracting a finite value from itself gives zero.

---

<!-- End generated reference -->

A detector can record a background even when the light source is off.
Subtract a dark measurement at each pixel to estimate the signal above that
background.

<!-- shared:definition -->
## Mathematical Definition

At any position $x$, the difference combines the two values at $x$.

$$
(f - g)[x] = f[x] - g[x]
$$

For a pair of signals with $N$ samples, use the same index in each array.

$$
(f - g)[n] = f[n] - g[n], \quad n = 0, 1, \ldots, N-1
$$

## Two-Dimensional Signals

For two images, pair pixels with matching coordinates.

$$
h[x,y] = f[x,y] - g[x,y].
$$
<!-- /shared -->

<!-- shared:complex -->
## Complex Signals

Subtract the second real part from the first. Repeat for the imaginary parts.

$$
(f - g) = (f_{\text{re}} - g_{\text{re}}) + \mathrm{i}(f_{\text{im}} - g_{\text{im}})
$$
<!-- /shared -->

<!-- shared:example -->
## Why can a corrected reading be negative?

At three pixels, the light exposure gives 9, 4 and 2 counts. The dark
exposure gives 3, 4 and 3. Pair the readings by pixel and subtract the
dark exposure.

| Light | Dark | Difference |
| --- | --- | --- |
| 9 | 3 | 6 |
| 4 | 4 | 0 |
| 2 | 3 | -1 |

The third pixel recorded one count less during the light exposure.
The difference can fall below zero when the measurements fluctuate.
Keeping its sign lets you add back the dark exposure to recover the
original reading.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [9, 4, 2] }
const secondInput = { real: [3, 4, 3] }
const { real } = operate1D({ operation: 'subtract', input, secondInput })
console.table(Array.from(real, (value, n) => ({
  Light: input.real[n], Dark: secondInput.real[n], Difference: value
})))
```

<!-- shared:spectrum -->
## Fourier Transform

```math
\mathcal{F}\{f - g\} = \mathcal{F}\{f\} - \mathcal{F}\{g\}
```

Floating-point results are rounded. Subtracting nearly equal measurements can
expose uncertainty already present in those measurements. Subtraction cannot
recover digits lost before the calculation. There is no clipping or normalization.
<!-- /shared -->

## Check the result

Reverse the exposures and every difference changes sign. Match the
length and origin of the arrays first. A shift by even one pixel pairs
some readings with the wrong background.

See the [implementation](../src/signals/operations/binary/MinusOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=subtract) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Subtract)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:binary:subtract). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

[Documentation of code correctness (2D operators, Subtract)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:binary:subtract). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-29.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
