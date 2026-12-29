# Running sums and integration

<!-- Generated from Chirplet article metadata -->

## Summary

Integral computes a running sum from the first stored sample through the current sample. Each output includes the input at that position.

$$
g[n]=\sum_{k=0}^{n}f[k]
$$

## Parameters

- **Normalize** ($norm$) — Divide every cumulative value by the full signal length N

## Properties

- **Linear**: Running sums distribute over addition and constant scaling.
- **Inclusive**: The first output equals the first input, divided by $N$ if Normalize is on.
- **Complex signals**: Real and imaginary components accumulate independently.
- **Initial condition**: Accumulation starts at zero before the first stored sample.

---

<!-- End generated reference -->

Each entry of a running sum includes the current sample and all the
samples before it. A negative sample reduces the total.

<!-- shared:definition -->
## Calculation and Normalization

Count stored positions from $n=0$ at the left edge. The total before that
first sample is zero.

$$g[n]=\sum_{k=0}^{n}f[k].$$
<!-- /shared -->

<!-- shared:example -->
## Which sum gives the mean?

For $2,-1,3$, compare the running total with its normalized value.
Each normalized entry uses the full length $N=3$ as its divisor.

| Sample | Input | Sum | Normalized |
| --- | --- | --- | --- |
| 0 | 2 | 2 | 0.666667 |
| 1 | -1 | 1 | 0.333333 |
| 2 | 3 | 4 | 1.333333 |

At sample 1, the total is $2-1=1$. Dividing by 3 gives $1/3$.
Only the final entry, $4/3$, gives the mean of all three samples.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [2, -1, 3] }
const sum = normalize => operate1D({
  operation: 'integral', input, params: { normalize }
}).real
const raw = sum(false)
const normalized = sum(true)
console.table(input.real.map((value, n) => ({
  Sample: n, Input: value, Sum: raw[n], Normalized: normalized[n]
})))
```

<!-- shared:units -->
The operation adds the values without applying a physical sample interval.
On a uniform grid, give each sample a rectangle of width $\Delta x$ and
height equal to the sample value. Multiply the unnormalized sum by
$\Delta x$ to estimate the signed area. The full sum covers $N$ rectangles,
even though the distance between the first and last sample positions is
only $(N-1)\Delta x$.
<!-- /shared -->

<!-- shared:spectrum -->
## Frequency Interpretation

For a continuous complex sinusoid at a nonzero frequency $\xi$, integration
multiplies the sinusoid by $1/(\mathrm{i}2\pi\xi)$. The constant of
integration depends on the boundary condition.

For a discrete complex sinusoid, the unnormalized running sum has two
parts. One is a sinusoid at the same angular frequency $\omega$. The
other is a constant. When $\omega$ is not a multiple of $2\pi$, multiply
the input by $1/(1-e^{-\mathrm{i}\omega})$ to get the sinusoidal part.
The starting value determines the constant.

This matters even for a signal with zero mean. Applying that factor
to each nonzero frequency in its discrete Fourier transform gives the
oscillating part of the sum. To match the running sum, add the constant that
makes the running sum zero just before the first sample.

If the input has a nonzero mean, that mean also contributes a ramp.
For example, use a sequence of ones without normalization.
The total grows by one per sample. For a signal of length $N$ the
last value is $N$. If the sequence were to continue indefinitely, the
total would grow without bound even though the input stays at 1.
<!-- /shared -->

## Check the result

Subtract successive raw totals, using a starting value of zero. The
differences are $2-0$, $1-2$ and $4-1$, the original samples. Centering
the sample labels leaves the starting position at the first array entry.

See the [implementation](../src/signals/operations/unary/IntegralOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=integral) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:integral). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
