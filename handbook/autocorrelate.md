# Autocorrelation of a sampled signal

<!-- Generated from Chirplet article metadata -->

## Summary

Autocorrelation measures how closely a signal matches shifted copies of itself. The spacing between repeated peaks can reveal the period of the signal.

```math
R_{ff}[n]=\sum_k f_k\,f^*_{k-n}
```

## Parameters

- **Normalization** ($norm$) — Scales the raw lag sums. In the default coefficient mode, a nonzero input gives one at zero lag.
- **Boundary** ($boundary$) — Keep the input coordinates. Wrap repeats the samples. Zero outside treats missing samples as zero.

## Properties

- The raw sum reaches its largest magnitude at lag zero. Other lags can tie with it. With **Zero outside**, averaging over pairs can move the peak.
- Opposite lags give complex conjugates, $R_{ff}[-n] = \overline{R_{ff}[n]}$. For a real signal the two values are equal.
- At zero lag the raw value is the energy of the signal, $R_{ff}[0] = \sum_n |f[n]|^2$. This value is always real and nonnegative.
- With **Wrap**, a pattern that repeats across the entire signal gives a peak at each repeating lag.

---

<!-- End generated reference -->

Compare a signal with a shifted copy of itself. The shift is called
the lag. A circular shift carries samples past one end of the array
back to the other end.

<!-- shared:definition -->
## Circular Definition

```math
R_{ff}[n]=\sum_{k=0}^{N-1} f[k]\,\overline{f[(k-n)\bmod N]}.
```

The bar over the shifted sample means to take its complex conjugate.
At lag zero the equation gives $R_{ff}[0]=\sum_k |f[k]|^2$.
The values at opposite lags are complex conjugates,
$R_{ff}[-n]=\overline{R_{ff}[n]}$.
This property is called *Hermitian symmetry*. For a real signal,
the values at opposite lags are equal.
<!-- /shared -->

<!-- shared:example -->
## Can the autocorrelation of a signal be imaginary?

Use $f=(1,\mathrm{i},0,0)$ with index zero first. Sum the products
without dividing by energy. The four lags represent all distinct circular
shifts of the copy.

| Lag | Real | Imaginary |
| --- | --- | --- |
| 0 | 2 | 0 |
| 1 | 0 | 1 |
| 2 | 0 | 0 |
| 3 | 0 | -1 |

At lag 1 only one product survives, $\mathrm{i}\cdot\overline{1}=\mathrm{i}$.
At lag 3, equivalent to lag $-1$, the product is $`1\cdot\overline{\mathrm{i}} =-\mathrm{i}`$. The opposite lags form a conjugate pair. At lag 2 no two
nonzero samples overlap.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [1, 0, 0, 0], imag: [0, 1, 0, 0], zeroCentered: false }
const { real, imag } = operate1D({
  operation: 'autocorrelate', input, params: { boundary: 'wrap', normalize: 'none' }
})
console.table(Array.from(real, (value, n) => ({
  Lag: n, Real: value, Imaginary: imag[n]
})))
```

<!-- shared:relation -->
## Connection to Convolution

With circular boundaries, autocorrelation is convolution with a conjugate-reversed copy.

```math
R_{ff}=f\star f=f*\overline{f[-n]}.
```

It is generally not convolution with an unchanged copy. In the continuous case,
the corresponding raw expression is
$`R_{ff}(\tau)=\int f(t)\overline{f(t-\tau)}\,dt`$.
<!-- /shared -->

## Check the result

The energy is $1^2+1^2=2$, the first entry in the table. By default
`normalize: 'coefficient'` divides the raw sum by that energy for a nonzero
signal. The all-zero input gives zero. Neither calculation subtracts the
mean.

See the [implementation](../src/signals/operations/unary/AutoCorrelateOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=autocorrelate) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:autocorrelate). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
