# Scaling to unit energy or unit peak

<!-- Generated from Chirplet article metadata -->

## Summary

Normalize scales every sample or pixel by the same factor. The resulting signal has either unit energy or a peak magnitude of 1, depending on the chosen mode. A zero signal stays zero.

```math
\mathcal{N}_p(f)=\begin{cases}\dfrac{f}{\lVert f\rVert_p} & f\ne0 \\ 0 & f=0\end{cases}
```

## Parameters

- **Mode** ($mode$) — Energy uses the sum of the squared magnitudes. Peak magnitude uses the largest magnitude.

## Properties

- A zero signal stays zero in both modes.
- The same positive divisor scales both components of every nonzero sample, so the phase stays the same.
- In exact arithmetic, applying the same mode a second time leaves the result unchanged.

---

<!-- End generated reference -->

One divisor scales every sample, preserving relative amplitudes.
Choose the divisor according to whether the total energy or the largest
magnitude should equal one.

<!-- shared:definition -->
## How to calculate the divisor

Write $f[k]$ for one sample or pixel. The energy is the sum of the
squared magnitudes over all samples. The operation takes the square root of
that sum for the energy divisor. The peak divisor is the largest
magnitude anywhere in the input.

$$
\lVert f\rVert_2=\sqrt{\sum_k |f[k]|^2},\qquad
\lVert f\rVert_\infty=\max_k |f[k]|.
$$

Neither divisor includes a sample-spacing factor. Both divisors
vanish only when the **entire** input is zero.
The operation leaves a zero input unchanged because no divisor could give it unit energy
or a peak of 1.
<!-- /shared -->

<!-- shared:example -->
## When does a unit peak give more than one unit of energy?

Take four real samples $3,0,-4,0$. Their energy is $9+16=25$,
so energy normalization divides by 5. The peak magnitude is 4,
so peak normalization divides by 4. The last two columns show the
scaled samples.

| Input | Energy | Peak |
| --- | --- | --- |
| 3 | 0.6 | 0.75 |
| 0 | 0 | 0 |
| -4 | -0.8 | -1 |
| 0 | 0 | 0 |

The energy-normalized samples contribute $0.36+0.64=1$ in total.
The peak-normalized sample at $-1$ already contributes 1. The smaller
one adds $0.75^2$, bringing the total to 1.5625.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [3, 0, -4, 0] }
const normalize = mode => operate1D({
  operation: 'normalize', input, params: { mode }
}).real
const energy = normalize('energy')
const peak = normalize('peak')
console.table(input.real.map((value, n) => ({
  Input: value, Energy: energy[n], Peak: peak[n]
})))
```

## Check the result

The two nonzero sample values have ratio −0.75 in both columns.
Multiplying the columns by their respective divisors restores the
original samples. Retain the divisor separately to recover the scale.

See the [implementation](../src/signals/operations/unary/NormalizeOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=normalize) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Normalize)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:normalize). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

[Documentation of code correctness (2D operators, Normalize)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:normalize). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
