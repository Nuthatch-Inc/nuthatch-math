# Threshold tests and output values

<!-- Generated from Chirplet article metadata -->

## Summary

Threshold compares individual components or the magnitude of a complex value with a cutoff. The result can be a binary mask or the input values that pass the test, with the others set to zero.

```math
T(v, t) =
\begin{cases}
1 & \text{if } |v| \geq t \\ 0 & \text{if } |v| \lt t
\end{cases}
```

## Parameters

- **Threshold** ($t$) — Comparison value; signed thresholds are allowed
- **Mode** ($mode$) — 'Binary' returns the selected high or low level (1 or 0 by default, fixed in 2D); 'To-zero' passes through values that meet the threshold and zeros the rest
- **Absolute** ($abs$) — Compare |value| to threshold
- **Invert** ($inv$) — Swap which side passes and which is rejected
- **Complex** ($complex$) — 'Magnitude' compares |z| = √(r² + q²), where z = r + iq; 'Independent' thresholds real and imaginary parts separately
- **High output (h)** ($h$) — Binary mode in Operator 1D. Output when the test passes.
- **Low output (l)** ($l$) — Binary mode in Operator 1D. Output when the test fails.

## Properties

- **Nonlinear**: Not a linear operation.
- **Two modes**: Binary outputs 1/0 by default; To-zero preserves values that pass the comparison.
- **Complex support**: Magnitude-based or component-wise thresholding.

---

<!-- End generated reference -->

A threshold test compares a value with a cutoff. A binary mask records
which values pass. A to-zero filter keeps the values that pass and
removes the others.

<!-- shared:mode -->
## Mode

**Binary** returns the high output when the test passes and the low
output when it fails. The default levels are 1 and 0. In one dimension
you can change either level.

```math
T_\text{bin}(f, t) =
\begin{cases}
1 & \text{test passes} \\ 0 & \text{test fails}
\end{cases}
```

**To-zero** returns the original value when the test passes and zero
when it fails.

```math
T_\text{tz}(f, t) =
\begin{cases}
f & \text{test passes} \\ 0 & \text{test fails}
\end{cases}
```
<!-- /shared -->

<!-- shared:example -->
## Does a sample exactly at the cutoff pass?

Compare signed real components with $t=2$, leaving absolute value
off. A normal test passes $f\geq2$. Its inverse passes $f\lt2$. Compare
both binary masks with the to-zero result for the normal test.

| Input | Binary | Inverted | Kept |
| --- | --- | --- | --- |
| -3 | 0 | 1 | 0 |
| 1 | 0 | 1 | 0 |
| 2 | 1 | 0 | 2 |
| 3 | 1 | 0 | 3 |

The sample at 2 passes the normal test and fails the inverted test.
At $-3$ the normal test fails. Taking the absolute value before comparison
would make that sample pass because $|-3|=3$.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [-3, 1, 2, 3] }
const apply = (mode, invert) => operate1D({
  operation: 'threshold', input, params: { threshold: 2, absolute: false, mode, invert }
}).real
const binary = apply('binary', false)
const inverse = apply('binary', true)
const kept = apply('tozero', false)
console.table(input.real.map((value, n) => ({
  Input: value, Binary: binary[n], Inverted: inverse[n], Kept: kept[n]
})))
```

## Check the result

Every pair of binary readings sums to 1. Multiplying the input by
the normal mask gives the last column. The example reads the real output
of independent component tests. For a single decision on a complex sample
use `complexMode: 'magnitude'`.

See the [implementation](../src/signals/operations/unary/ThresholdOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=threshold) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Threshold)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:threshold). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D operators, Threshold)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:threshold). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
