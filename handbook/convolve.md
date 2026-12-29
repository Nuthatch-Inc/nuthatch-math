# Convolution of sampled signals

<!-- Generated from Chirplet article metadata -->

## Summary

Convolution adds shifted copies of a signal, weighted by the samples of a filter. The boundary setting determines how the calculation treats positions beyond the ends of the signal.

```math
(f*h)_n=\sum_k f_k\,h_{n-k}
```

## Parameters

- **Normalization** ($norm$) — Scales the output or the filter. By default, a filter with a resolvable nonzero sum is divided by that sum, giving unit DC gain.
- **Boundary** ($boundary$) — Keep the input coordinates. Wrap repeats the samples. Zero outside treats missing samples as zero.

## Properties

- **Order.** Swapping the inputs leaves the raw sum unchanged. The default setting divides by the sum of the second input, so swapping the inputs can change that result.
- **Grouping.** Raw circular sums are associative. With Zero outside, cropping an intermediate result can change the final answer.
- **Identity.** A unit impulse at the origin leaves the signal unchanged, so $`f * \delta = f`$.
- **Linearity.** With one input fixed, raw convolution is linear in the other. For example, $`f * (ag + bh) = a(f * g) + b(f * h)`$.

---

<!-- End generated reference -->

A convolution applies the same set of filter weights at successive
positions. Each nonzero weight, also called a tap, selects one shifted
copy of the signal.

<!-- shared:definition -->
## Mathematical Definition

For a zero-indexed signal with $N$ samples, read $h$ at the indicated
coordinate using the chosen boundary. With a centered origin, sum over
the centered coordinates of $f$ instead. Write $`y=f*h`$.

```math
y[n]=\sum_k f[k]\,h[n-k]
```

The sum slides the reversed kernel $h[-k]$ across the signal $f[k]$, multiplying and summing at each position.
<!-- /shared -->

<!-- shared:example -->
## How can a filter measure the change since the previous sample?

Take $f=(1,3,6,10)$ and $h=(1,-1,0,0)$ with the origin first.
The two taps give $y[n]=f[n]-f[n-1]$. Use the raw sum because the taps
add to zero. Compare circular extension with zero outside the record.

| Index | Input | Circular | Zero outside |
| --- | --- | --- | --- |
| 0 | 1 | -9 | 1 |
| 1 | 3 | 2 | 2 |
| 2 | 6 | 3 | 3 |
| 3 | 10 | 4 | 4 |

With circular extension the first sample follows 10, so the first
output is $1-10=-9$. With zero extension it follows 0. The remaining
three differences use samples inside the record.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [1, 3, 6, 10], zeroCentered: false }
const secondInput = { real: [1, -1, 0, 0], zeroCentered: false }
const difference = boundary => operate1D({
  operation: 'convolve', input, secondInput, params: { boundary, normalize: 'none' }
}).real
const circular = difference('wrap')
const finite = difference('zero')
console.table(input.real.map((value, n) => ({
  Index: n, Input: value, Circular: circular[n], 'Zero outside': finite[n]
})))
```

<!-- shared:continuous -->
## Continuous Convolution

For a continuous input, replace the sum by an integral over the real line.

```math
y(x) = \int_{-\infty}^{\infty} f(t)\,h(x-t)\,dt
```
<!-- /shared -->

<!-- shared:spectrum -->
## Convolution Theorem

For the continuous transform, or an unnormalized forward DFT with circular boundaries,

```math
\mathcal{F}\{f * h\} = \mathcal{F}\{f\} \cdot \mathcal{F}\{h\}
```

To compute circular convolution with an FFT, transform both inputs, multiply corresponding bins and apply the inverse transform.

For a unitary transform the raw circular sum obeys
$`\mathcal{F}_u\{f*h\}=\sqrt{N}\,F_u H_u`$.
<!-- /shared -->

## Check the result

Add each output column. The circular differences sum to zero because
every sample appears once with each sign. The zero-extended differences
sum to the last input value. Both operations retain the original four
positions. The longer tail of a full linear convolution is omitted.

See the [implementation](../src/signals/operations/binary/ConvolveOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=convolve) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:binary:convolve). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
