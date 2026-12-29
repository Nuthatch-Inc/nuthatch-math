# Fractional Fourier Transform

<!-- Generated from Chirplet article metadata -->

## Summary

A unitary discrete fractional Fourier transform, displayed as a field of angle-indexed rows.

$$
F_{\alpha}x = \sum_k e^{-\mathrm{i}\alpha m_k} v_k v_k^{\mathsf T} x
$$

## Parameters

- **Angle Count** ($M$) — Number of angle rows, from 2 to 361, subject to the workload limit.
- **Minimum Angle** ($\alpha_{\min}$) — First angle in radians.
- **Maximum Angle** ($\alpha_{\max}$) — Last angle in radians.

---

<!-- End generated reference -->

<!-- shared:example -->
## Why does a four-sample basis include order 4?

A fractional Fourier transform multiplies the basis vector of order $m$ by $e^{-\mathrm{i}m\alpha}$. For four samples, consider a quarter turn, $\alpha=\pi/2$. The table lists the multiplier for each order in the order that the library stores the vectors.

| Order | Real | Imaginary |
| --- | --- | --- |
| 0 | 1.000000 | 0.000000 |
| 2 | -1.000000 | 0.000000 |
| 4 | 1.000000 | 0.000000 |
| 1 | 0.000000 | -1.000000 |

Orders 0 and 4 both give the multiplier 1, which occurs twice for this four-point Fourier transform. Using order 3 in place of 4 would give $+\mathrm{i}$ instead. At intermediate angles the distinction still matters. At $\alpha=\pi/4$, orders 0 and 4 give opposite signs.
<!-- /shared -->

## Run the calculation

```js
import { createFrFTBasis } from '@nuthatch/math/analysis'

const { orders } = createFrFTBasis(4)
const angle = Math.PI / 2
console.table(Array.from(orders, Order => ({
  Order, Real: Math.cos(Order * angle), Imaginary: -Math.sin(Order * angle)
})))
```

The [basis constructor](../src/signals/transforms/frftBasis.js) supplies the orders. This calculation checks the phase assigned to each order. It does not apply the full [graphics processor transform](../src/signals/transforms/gpuFractionalFourier.js) to a signal.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=frft) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#stack:frft). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-28. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
