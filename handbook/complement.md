# A finite-series complement filter

<!-- Generated from Chirplet article metadata -->

## Summary

Constructs a bounded approximate inverse-filter kernel from the input spectrum.

```math
C_p(f)=\mathcal F_u^{-1}\!\left[e^{-\mathrm{i}\arg F}\sum_{j=0}^{p}(1-|F|/M)^j\right],\quad F=\mathcal F_u f,\ M=\max|F|
```

## Parameters

- **Order** ($p$) — Finite-series order, a whole number from 1 to 20.

---

<!-- End generated reference -->

This operation designs a kernel from a signal’s spectrum. Raising the
order increases the weight given to weak frequency components.

<!-- shared:definition -->
## Definition

Let $F=\mathcal F_u f$ be the unitary discrete Fourier transform (DFT). The forward and inverse transforms
both divide by $\sqrt N$, where $N$ is the total number of samples or pixels.
For a nonzero spectrum, define

$$M=\max_k|F[k]|,\qquad q[k]=1-|F[k]|/M,$$

$$G_p[k]=\sum_{j=0}^{p}q[k]^j,\qquad
H_p[k]=G_p[k]e^{-\mathrm{i}\arg F[k]}.$$
<!-- /shared -->

<!-- shared:limits -->
At a zero bin in a nonzero spectrum the operation uses phase zero, giving $H_p=p+1$ there.
For an entirely zero input, the operation returns zero. These explicit conventions
avoid dividing by zero. They do not recover missing spectral information.

## What the finite series does

At the largest spectral magnitude, $q=0$ and $G_p=1$. For smaller nonzero
magnitudes, $0\lt q\lt1$ and

$$G_p=\frac{1-q^{p+1}}{1-q}\longrightarrow\frac{M}{|F|}
\quad\text{as }p\longrightarrow\infty.$$

Together with the negated phase, this tends to $M/F$ **where $F\ne0$**.
<!-- /shared -->

<!-- shared:example -->
## What kernel comes from a spectrum with a two-to-one ratio?

Take $f=(3,1)$ with the origin first. Its unitary transform is
$(4,2)/\sqrt{2}$. Both phases are zero, so $q$ is 0 in the first bin
and $1/2$ in the second. For order 2, the two gains are 1 and
$1+1/2+1/4=1.75$.

| Index | Kernel |
| --- | --- |
| 0 | 1.944544 |
| 1 | -0.530330 |

The inverse unitary transform returns the kernel. Its first sample
is $(1+1.75)/\sqrt{2}$, and its second is $(1-1.75)/\sqrt{2}$.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [3, 1], zeroCentered: false }
const { real } = operate1D({
  operation: 'complement', input, params: { order: 2 }
})
console.table(Array.from(real, (value, n) => ({
  Index: n, Kernel: value
})))
```

## Check the result

Add the two kernel samples and divide by $\sqrt{2}$ to recover gain 1.
Subtract and divide by $\sqrt{2}$ to recover 1.75. At any finite order
$p$ the geometric sum is bounded by $p+1$. The operation returns the
kernel itself. Apply [convolution](convolve.md) separately to filter
another signal.

See the [implementation](../src/signals/operations/unary/ComplementFilterOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=complement) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Complement)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:complement). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D operators, Complement)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:complement). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
