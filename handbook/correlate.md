# Cross-correlation and lag direction

<!-- Generated from Chirplet article metadata -->

## Summary

Cross-correlation measures how closely a signal matches a reference at each shift. At zero shift, the unnormalized result is the complex inner product of the two inputs.

```math
(f\star m)_n=\sum_k f_k\,m^*_{k-n}
```

## Parameters

- **Normalization** ($norm$) — Scales the output or the reference. By default, a nonzero reference is scaled to unit energy.
- **Boundary** ($boundary$) — Keep the input coordinates. Wrap repeats the samples. Zero outside treats missing samples as zero.

## Properties

- **Input order.** Swapping the input and reference can move the peak and change the phase.
- **Conjugate symmetry of the raw sum.** Where both lags are present, $`(f \star m)[n] = (m \star f)^*[-n]`$. With Wrap, read the lag modulo the signal length.
- A peak of $|f \star m|$ gives a candidate alignment. Repeated patterns can give several equal peaks.
- At zero lag, the raw result sums each input sample times the conjugate of its reference sample.

---

<!-- End generated reference -->

A cross-correlation measures how closely an input matches a shifted
reference. This convention conjugates the second signal and subtracts the
lag from its index. A positive lag moves the reference toward larger
indices. Write $f$ for the input, $m$ for the reference and $r$ for the
raw correlation. Circular indexing wraps the reference at both ends.

<!-- shared:definition -->
```math
r[n] = (f\star m)[n] = \sum_k f[k]\,m^*[k - n]
```

A positive lag shifts the reference $m$ to the right. The star on
$m$ means complex conjugation. With centered coordinates, let $k$
run over the centered input indices.
<!-- /shared -->

<!-- shared:example -->
## Which lag aligns a complex pulse with its reference?

Put the origin first. Take $f=(2,0,2+2\mathrm{i},0)$ and
$m=(0,1+\mathrm{i},0,0)$. Use circular boundaries and raw sums. The
reference has only one nonzero sample, so at lag $n$ multiply
$f[(1+n)\bmod 4]$ by $1-\mathrm{i}$.

| Lag | Real | Imaginary |
| --- | --- | --- |
| 0 | 0 | 0 |
| 1 | 4 | 0 |
| 2 | 0 | 0 |
| 3 | 2 | -2 |

Moving the reference right one place aligns the pulses at index 2.
Their product after conjugation is $(2+2\mathrm{i})(1-\mathrm{i})=4$.
A shift of three places wraps the reference to index 0, giving
$2(1-\mathrm{i})$. Its magnitude is only $\sqrt{8}$.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [2, 0, 2, 0], imag: [0, 0, 2, 0], zeroCentered: false }
const secondInput = { real: [0, 1, 0, 0], imag: [0, 1, 0, 0], zeroCentered: false }
const { real, imag } = operate1D({
  operation: 'correlate', input, secondInput, params: { boundary: 'wrap', normalize: 'none' }
})
console.table(Array.from(real, (value, n) => ({
  Lag: n, Real: value, Imaginary: imag[n]
})))
```

<!-- shared:continuous -->
## Continuous Cross-Correlation

For continuous signals, integrate over the real line.

```math
(f \star m)[x] = \int_{-\infty}^{\infty} f[\alpha]\,m^*[\alpha - x]\,d\alpha
```

Equivalently, convolve the input with the conjugate-reversed reference.

```math
f \star m = f * m^*[-x]
```
<!-- /shared -->

## Check the result

Swapping the signals conjugates the raw values and reverses the lags.
The value 4 moves from lag 1 to lag 3. By default the operation scales
the reference to unit energy, which would divide the original table by
$\sqrt{2}$. The scaling after a swap would depend on the other signal.

See the [implementation](../src/signals/operations/binary/CorrelateOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=correlate) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:binary:correlate). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
