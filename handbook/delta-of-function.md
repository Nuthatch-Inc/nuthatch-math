# Estimating the delta of a sampled function

<!-- Generated from Chirplet article metadata -->

## Summary

This operation estimates an impulse at each zero crossing of a sampled real signal. The steeper the slope at the crossing, the smaller the weight of the impulse.

$$
\delta(f(x))=\sum_{f(r)=0}\frac{\delta(x-r)}{|f'(r)|}
$$

## Parameters

- **Circular** — Join the last sample to the first to measure a repeating signal.

## Properties

- **Scaling.** Multiplying the input by a nonzero constant divides each impulse weight by the absolute value of that constant.
- **Output.** The result is real and nonnegative. A signal with no crossings and no zeros gives all zeros.

---

<!-- End generated reference -->

Near a simple root $r$ of a smooth real function, the distribution
$\delta(f(x))$ contributes an impulse with weight $1/|f'(r)|$.
A steeper crossing spends less distance near zero. Linear interpolation
gives a way to estimate both the location and weight from samples.

<!-- shared:definition -->
## How the estimate works

Draw a straight segment between each pair of consecutive
samples. Suppose the values $a$ and $b$ have opposite signs. Write
$d=|a|+|b|$. The crossing is a fraction $t=|a|/d$ along the segment.
The two samples receive

$$w_\mathrm{left}=\frac{1-t}{d},\qquad
w_\mathrm{right}=\frac{t}{d}.$$

Contributions add when two crossings share a sample. This split preserves
the weight and center of each impulse. It can give a single impulse a
nonzero displayed width.

When one sample is exactly zero and its neighbors have opposite signs,
both segments end at the same crossing. Each segment contributes half the
reciprocal of its slope magnitude. This is what we get by replacing the
delta with a narrow symmetric pulse and shrinking the pulse around zero.
At an open endpoint only one segment contributes.
<!-- /shared -->

<!-- shared:example -->
## How much weight lands between two crossings?

Take the real values $-1,3,-1$ at indices 0, 1 and 2. The line rises
through zero at $1/4$ and falls through zero at $1+3/4$. The magnitude
of each slope is 4, giving weight $1/4$ at each crossing.

| Index | Value | Weight |
| --- | --- | --- |
| 0 | -1 | 0.1875 |
| 1 | 3 | 0.125 |
| 2 | -1 | 0.1875 |

The first crossing puts $3/16$ at index 0 and $1/16$ at index 1.
The second adds another $1/16$ at index 1 and $3/16$ at index 2. The
total is $1/2$, and the two equal outer weights place the centroid at 1.

## If the zeros are exact, are the weights exact too?

Consider the cubic $f(x)=x^3/4-x$. The samples at $x=1,2,3$ are
$-3/4,0,15/4$. The zero is exactly at 2. The derivative of the smooth
cubic there is 2, so the continuous impulse has weight $1/2$.

The straight segments through the same three points have slopes $3/4$
and $15/4$. Their contributions at the middle sample add up to

$$
\frac{1}{2}\frac{4}{3}+\frac{1}{2}\frac{4}{15}=\frac{4}{5}.
$$

The straight segments locate the crossing correctly. The slopes explain
why the sampled result gives that crossing too much weight.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [-1, 3, -1], zeroCentered: false }
const { real } = operate1D({
  operation: 'delta-of-function', input, params: { circular: false }
})
console.table(Array.from(real, (value, n) => ({
  Index: n, Value: input.real[n], Weight: value
})))
```

<!-- shared:limits -->
The operation sees the sampled values only. A small nonzero value keeps
its sign. Two crossings inside a single step can go undetected. A jump
between opposite signs can look like a crossing, and a flat slope near
zero can make the estimate very sensitive to noise. To check the estimate,
sample the same interval more densely. Multiply each total by its own
sample spacing before comparing the results.
<!-- /shared -->

## Check the result

Double the three values. Both slopes double, so each weight halves
while both crossing positions stay fixed. The operation requires at least
two real samples. Adjacent zeros and an interior zero that only touches the
axis are rejected. Multiply the total by the physical sample spacing if
one index step represents more or less than one unit.

See the [implementation](../src/signals/operations/unary/DeltaOfFunctionOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=delta-of-function) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-29, for readability by GPT-6.3 Astra Max on 2026-12-29, for editing by GPT-6.3 Astra Max on 2026-12-29.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:delta-of-function). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-29.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
