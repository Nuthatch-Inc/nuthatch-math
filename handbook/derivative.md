# Finite differences of sampled signals

<!-- Generated from Chirplet article metadata -->

## Summary

Derivative estimates the slope or curvature of a signal from differences between nearby samples. The boundary setting determines whether the two ends of the signal count as neighbors.

$$
Df[n] = \frac{f[n+1]-f[n-1]}{2}
$$

## Parameters

- **Stencil** ($D$) — Central first, Forward first, Backward first or Central second
- **Circular** ($circ$) — Wrap at both ends. Turn off to use the nearest samples inside the interval.

## Properties

- **Linear.** Each stencil acts independently on the real and imaginary channels.
- **Constant rejection.** Adding the same constant to every sample leaves all differences unchanged.

---

<!-- End generated reference -->

A derivative measures a rate of change. A finite difference estimates
it from nearby samples. The set of positions and weights in the estimate
is called a stencil.

<!-- shared:stencils -->
## Choose the stencil

- **Central first** estimates the slope at $n$ from both sides.
  It uses $D_0 f[n]=(f[n+1]-f[n-1])/2$.
- **Forward first** measures the change over the next step,
  $D_+ f[n]=f[n+1]-f[n]$.
- **Backward first** measures the change over the previous step,
  $D_- f[n]=f[n]-f[n-1]$.
- **Central second** measures the change in slope,
  $D_2 f[n]=f[n+1]-2f[n]+f[n-1]$.

The first differences are per sample. For a physical spacing $h$,
divide the first differences by $h$ and the second difference by $h^2$.
At an interior sample, the forward slope estimates the derivative half a
step to the right of the displayed index. The backward slope estimates
it half a step to the left. For example, if $f[n]=n^2$,
the three slope estimates are $2n$, $2n+1$ and $2n-1$. The second
difference there is 2.
<!-- /shared -->

<!-- shared:edges -->
## What happens at the ends

With circular boundaries, the first and last samples are neighbors. A ramp
therefore has a jump at the join. Centering the axis changes the labels
and leaves these neighbors in place.

With open boundaries, count the samples from the left, starting at 0.
All three first differences use $f[1]-f[0]$ on the left and
$f[N-1]-f[N-2]$ on the right. This requires at least two samples.
The second difference uses the first three samples on the left and
the last three on the right. Each endpoint repeats the nearest interior
estimate. This requires at least three samples.
<!-- /shared -->

<!-- shared:example -->
## Why does a rising line have negative slopes at the ends?

Compare the central first difference on the samples $-2,-1,0,1$
with circular and open boundaries. The input rises by one at every
step inside the interval.

| Input | Circular | Open |
| --- | --- | --- |
| -2 | -1 | 1 |
| -1 | 1 | 1 |
| 0 | 1 | 1 |
| 1 | -1 | 1 |

At the left end the circular difference is $(-1-1)/2=-1$.
The open difference uses $-1-(-2)=1$. At the right end the circular
difference is $(-2-0)/2=-1$, while the open difference is $1-0=1$.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [-2, -1, 0, 1] }
const slope = circular => operate1D({
  operation: 'derivative', input, params: { stencil: 'central', circular }
}).real
const wrapped = slope(true)
const open = slope(false)
console.table(input.real.map((value, n) => ({
  Input: value, Circular: wrapped[n], Open: open[n]
})))
```

<!-- shared:response -->
## Frequency and phase

For a periodic complex sinusoid $e^{\mathrm{i}\omega n}$ with
$\omega=2\pi k/N$ radians per sample, the circular stencils multiply
the sinusoid by these factors.

```math
\begin{aligned}
H(\omega)&=\mathrm{i}\sin\omega\\ H_+(\omega)&=e^{\mathrm{i}\omega}-1\\ H_-(\omega)&=1-e^{-\mathrm{i}\omega}\\ H_2(\omega)&=-4\sin^2(\omega/2)
\end{aligned}
```

The continuous first derivative multiplies by $\mathrm{i}\omega$ at
unit spacing. The central first difference approximates this near zero.
For a cosine, it gives $`-\sin\omega\,\sin(\omega n)`$.
<!-- /shared -->

## Check the result

Sum the circular column. It must give zero because each input appears
once with weight $1/2$ and once with weight $-1/2$. The open calculation
has no such constraint.

See the [implementation](../src/signals/operations/unary/DerivativeOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=derivative) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:derivative). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
