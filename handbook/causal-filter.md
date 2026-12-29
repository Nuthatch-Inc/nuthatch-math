# Filtering a signal from rest

<!-- Generated from Chirplet article metadata -->

## Summary

A causal filter computes each output from the current input and earlier values. Chirplet can include up to two previous inputs and two previous outputs.

$$
y[n]=\sum_{k=0}^2 b_k x[n-k]-\sum_{k=1}^2 a_k y[n-k]
$$

## Parameters

- **Input b₀** ($b_0$) — Weight of the current input.
- **Input b₁** ($b_1$) — Weight of the previous input.
- **Input b₂** ($b_2$) — Weight of the input two samples back.
- **Subtract a₁** ($a_1$) — Subtract this coefficient times the previous output.
- **Subtract a₂** ($a_2$) — Subtract this coefficient times the output two samples back.

---

<!-- End generated reference -->

A causal filter uses the current and earlier inputs. Feedback lets
earlier outputs affect the next result. With two delays the recurrence is

$$
y[n]=b_0 x[n]+b_1 x[n-1]+b_2 x[n-2]-a_1 y[n-1]-a_2 y[n-2].
$$

<!-- shared:initial -->
## Start from rest

Each calculation starts at the first sample on the left, even on a centered
grid. All earlier inputs and outputs are zero. A pulse at the final sample
cannot affect the beginning. To see more of a long response, add room
after the drive.

The coefficients are real. They act separately on the real and imaginary
parts of a complex signal. A delay of one means one sample step.
<!-- /shared -->

<!-- shared:example -->
## How quickly does a constant input reach its steady output?

Start at rest and supply four samples of value 2. Choose $b_0=1$,
$a_1=-1/2$ and set the other three coefficients to zero. The filter
subtracts a negative coefficient, so $y[n]=2+y[n-1]/2$.

| Sample | Output | Gap |
| --- | --- | --- |
| 0 | 2 | 2 |
| 1 | 3 | 1 |
| 2 | 3.5 | 0.5 |
| 3 | 3.75 | 0.25 |

A steady output must satisfy $y=2+y/2$, giving $y=4$.
Each step halves the remaining gap $4-y[n]$.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [2, 2, 2, 2], zeroCentered: false }
const { real } = operate1D({
  operation: 'causal-filter', input, params: { b0: 1, b1: 0, b2: 0, a1: -0.5, a2: 0 }
})
console.table(Array.from(real, (value, n) => ({
  Sample: n, Output: value, Gap: 4 - value
})))
```

## Check the result

At step $n$, the finite geometric sum
$2\sum_{k=0}^n 2^{-k}=4(1-2^{-(n+1)})$ gives the same output.
The recurrence starts afresh with each call. Joining separately filtered
blocks would therefore introduce a new start at each boundary.

See the [implementation](../src/signals/operations/unary/CausalFilterOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=causal-filter) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:causal-filter). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
