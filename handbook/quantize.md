# Rounding samples to quantization levels

<!-- Generated from Chirplet article metadata -->

## Summary

Quantize rounds the real and imaginary parts of each sample to discrete levels. The rounding rule and the treatment of values outside the available range determine the output.

$$
Q_b(x)=b R(x/b)
$$

## Parameters

- **Rounding** ($R$) — Choose Nearest, Down, Toward zero or Error diffusion. Only Error diffusion carries a residual forward.
- **Range** ($Q$) — Keep unrestricted levels, stop at a signed limit or wrap around to the other end.
- **Step Size** ($b$) — Positive spacing between adjacent levels in signal units.
- **Word length (bits)** ($B$) — For a signed fraction, choose 2 to 24 bits including one sign bit.

---

<!-- End generated reference -->

Quantization replaces each component by a permitted level. When the
levels are equally spaced by a positive step $b$, divide by $b$, round
and multiply by $b$ to return to the original units.

<!-- shared:example -->
## How do three rounding rules treat a negative value?

Use a step size of 1 and unrestricted levels. Compare rounding to the
nearest level with rounding down (floor) and toward zero (truncate).

| Input | Nearest | Floor | Truncate |
| --- | --- | --- | --- |
| -1.5 | -2 | -2 | -1 |
| -0.2 | 0 | -1 | 0 |
| 1.5 | 2 | 1 | 1 |
| 0 | 0 | 0 | 0 |

**Nearest** rounds halfway values away from zero.
**Down** chooses the highest level at or below the input.
**Toward zero** applies that rule to the absolute value and restores
the sign. For example, rounding $-0.2$ down gives $-1$, but rounding
it toward zero gives $0$.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [-1.5, -0.2, 1.5, 0] }
const round = mode => operate1D({
  operation: 'quantize', input, params: { mode, stepSize: 1 }
}).real
const nearest = round('nearest')
const floor = round('floor')
const truncate = round('truncate')
console.table(input.real.map((value, n) => ({
  Input: value, Nearest: nearest[n], Floor: floor[n], Truncate: truncate[n]
})))
```

<!-- shared:rule -->
The equation $Q_b(x)=bR(x/b)$ describes these three rules
with unrestricted levels. Here $b$ is the step size and $R$ is the
rounding rule. Each result depends on just one input sample.
<!-- /shared -->

<!-- shared:diffusion -->
## Where the error goes

With **Error diffusion** each component starts with zero incoming
error. Add the incoming error to the current sample and round to the
nearest level. At a tie use the higher level. For step $b$, the rule
in exact arithmetic is

```math
\begin{gathered}
v=x+e_{\rm in}\\ q=b\left\lfloor v/b+1/2\right\rfloor\\ e=v-q.
\end{gathered}
```

**In 1D** the next sample receives all of $e$. Start with a constant
of 0.375 and step 1. The first output is 0. The next input plus the
carry is 0.75, so the second output is 1 and the new carry is −0.25.
The first eight outputs are 0, 1, 0, 1, 0, 0, 1, 0. Their average is
0.375. In exact arithmetic the difference between the running input
and output sums is the current carry. It stays within half a step.
<!-- /shared -->

## Check the result

With nearest rounding each result lies within half a step of its
input. At $-1.5$ the two candidates are equally close. This operation
chooses $-2$, whereas JavaScript’s `Math.round(-1.5)` gives $-1$.

See the [implementation](../src/signals/operations/unary/QuantizeOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=quantize) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for illustrations by GPT-6.3 Astra Max on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Quantize)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:quantize). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D operators, Quantize)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:quantize). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
