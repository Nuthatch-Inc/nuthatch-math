# Shrinking wavelet coefficients

<!-- Generated from Chirplet article metadata -->

## Summary

Wavelet Shrink suppresses small samples or coefficients. Hard thresholding sets values below the magnitude threshold to zero and keeps the others unchanged. Soft thresholding reduces every magnitude by the threshold, stopping at zero.

$$
\eta_S(f, T) = \text{sign}(f) \cdot \max(0, |f| - T)
$$

## Parameters

- **Threshold** ($T$) — Magnitude cutoff for shrinkage
- **Soft Threshold** ($soft$) — Use soft thresholding (shrinkage) instead of hard cutoff

## Properties

- **Denoising**: Reduces noise by eliminating or shrinking small coefficients.
- **Nonlinear at positive thresholds**: A threshold of zero leaves the input unchanged.
- **Preserves phase**: Surviving nonzero coefficients keep their phase.
- **Continuity**: Soft thresholding is continuous. Hard thresholding jumps where the input magnitude equals a positive threshold.

---

<!-- End generated reference -->

Shrinkage suppresses small coefficients before reconstruction. This
operation expects coefficients as its input. Transform the signal into
the desired wavelet representation separately.

<!-- shared:definition -->
## Mathematical Definition

**Soft thresholding** reduces the absolute value of a real coefficient.

$$
\eta_S(f, T) = \text{sign}(f) \cdot \max(0, |f| - T)
$$

For a complex coefficient, the surviving part keeps its phase.

$$
\eta_S(f, T) = \frac{f}{|f|} \cdot \max(0, |f| - T)
$$

**Hard thresholding** preserves the full coefficient at and above the threshold.

```math
\eta_H(f, T) =
\begin{cases}
f & |f| \geq T \\ 0 & |f| \lt T
\end{cases}
```

Define the output at zero as zero, avoiding the undefined ratio $0/0$.
The threshold must be finite and nonnegative. At threshold zero, both modes
leave the input unchanged. Surviving nonzero coefficients keep their phase.
<!-- /shared -->

<!-- shared:example -->
## What happens just below, at and above the threshold?

Take four real coefficients and set $T=2$. Compare soft shrinkage
with a hard cutoff at the same magnitude.

| Input | Soft | Hard |
| --- | --- | --- |
| -5 | -3 | -5 |
| -2 | 0 | -2 |
| 1 | 0 | 0 |
| 3 | 1 | 3 |

The coefficient $-5$ loses two units of magnitude under the soft
rule and keeps its sign. At $-2$ the soft rule removes the entire
magnitude. Equality passes the hard test, so the hard result remains $-2$.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [-5, -2, 1, 3] }
const shrink = soft => operate1D({
  operation: 'waveletShrink', input, params: { threshold: 2, soft }
}).real
const soft = shrink(true)
const hard = shrink(false)
console.table(input.real.map((value, n) => ({
  Input: value, Soft: soft[n], Hard: hard[n]
})))
```

## Check the result

The soft output energy is $(-3)^2+1^2=10$. The hard output
energy is $25+4+9=38$. Their difference includes both the discarded
boundary coefficient and the reductions in the surviving coefficients.

See the [implementation](../src/signals/operations/unary/WaveletShrinkOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=waveletShrink) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:waveletShrink). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
