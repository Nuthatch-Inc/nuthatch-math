# Removing the mean of a signal

<!-- Generated from Chirplet article metadata -->

## Summary

Subtract Mean removes the constant component of a signal or image by subtracting the mean of all its samples from each one.

$$
(f - \mu_f)[x] = f[x] - \frac{1}{N}\sum_{n=0}^{N-1} f[n]
$$

## Properties

- **Removes DC**: Output has zero mean (DC component = 0).
- **Linear**: Subtract mean is a linear operation.
- **Preserves AC**: All non-DC frequency components are unchanged.
- **Idempotent**: Applying twice gives the same result as once.

---

<!-- End generated reference -->

A constant component shifts a signal’s mean. Subtract that mean
before comparing fluctuations around zero.

<!-- shared:definition -->
## Mathematical Definition

Average the real and imaginary parts of the $N$ samples separately.

$$
\mu_{\text{re}} = \frac{1}{N}\sum_{n=0}^{N-1} f_{\text{re}}[n], \quad
\mu_{\text{im}} = \frac{1}{N}\sum_{n=0}^{N-1} f_{\text{im}}[n]
$$

$$
g[x] = (f_{\text{re}}[x] - \mu_{\text{re}}) + \mathrm{i}(f_{\text{im}}[x] - \mu_{\text{im}})
$$

In 2D, $N$ is width times height and the sums include **every pixel**.
The operator uses the same complex mean for every row and column. A
cross-section shows one slice through that full-image result.
<!-- /shared -->

<!-- shared:example -->
## Does a zero mean require a zero sample?

Consider $1+\mathrm{i}$, $3+5\mathrm{i}$, $5+\mathrm{i}$ and
$7+5\mathrm{i}$. The real parts add to 16 and the imaginary parts to 12.
Subtract the mean $4+3\mathrm{i}$ from each sample.

| Sample | Real | Imaginary |
| --- | --- | --- |
| 0 | -3 | -2 |
| 1 | -1 | 2 |
| 2 | 1 | -2 |
| 3 | 3 | 2 |

Neither column contains a zero. Each column sums to zero because
subtracting four copies of the mean removes the original total.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [1, 3, 5, 7], imag: [1, 5, 1, 5] }
const { real, imag } = operate1D({ operation: 'subtractMean', input })
console.table(Array.from(real, (value, n) => ({
  Sample: n, Real: value, Imaginary: imag[n]
})))
```

<!-- shared:frequency -->
## Fourier Interpretation

For an unnormalized forward DFT, the mean is its zero-frequency (DC) bin divided by $N$.

$$
\mu = \frac{F[0]}{N}
$$

For a unitary FFT, $\mu=F[0]/\sqrt{N}$ instead. With a
forward FFT divided by $N$, its DC value is already the mean. Here $F[0]$ means
zero *frequency*. In centered storage that bin is at index $\lfloor N/2\rfloor$.

Subtracting the mean removes DC while leaving all other frequency bins unchanged,
up to floating-point error. In 2D, use the total number of pixels for $N$.
This projection is not invertible unless the removed mean is retained separately.
An offset can restore a known mean but cannot discover it from the centered result.
<!-- /shared -->

## Check the result

Add a constant to every input and repeat the calculation. The mean
changes by that constant, leaving the differences unchanged. With
floating-point samples a small residual mean can remain.

See the [implementation](../src/signals/operations/unary/SubtractMeanOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=subtractMean) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Subtract Mean)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:subtractMean). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D operators, Subtract Mean)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:subtractMean). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
