# 2D Hartley Transform

<!-- Generated from Chirplet article metadata -->

## Summary

Two-dimensional cosine-plus-sine transform, with unitary normalization by default.

```math
H[u,v]=\frac{1}{d}\sum_{x=0}^{N_x-1}\sum_{y=0}^{N_y-1} f[x,y]\operatorname{cas}\!\left(2\pi\left(\frac{ux}{N_x}+\frac{vy}{N_y}\right)\right)
```

## Parameters

- **Normalization** ($d$) — Divide the transform sum by 1, N or √N. N counts all pixels.

## Properties

- **Self-inverse**: Two unitary transforms recover the input.
- **Channel preserving**: Real inputs remain real; complex channels transform independently.
- **CAS kernel**: Uses cos + sin of the sum of the two coordinate phases.

---

<!-- End generated reference -->

<!-- shared:principle -->
## Definition

```math
H[u,v]=\frac{1}{d}\sum_{x=0}^{N_x-1}\sum_{y=0}^{N_y-1} f[x,y]\operatorname{cas}\!\left(2\pi\left(\frac{ux}{N_x}+\frac{vy}{N_y}\right)\right).
```

Here $N_x$ counts columns, $N_y$ counts rows, and
$\operatorname{cas}(\theta)=\cos\theta+\sin\theta$. The horizontal and
vertical phases are added before evaluating this function. Applying 1D
Hartley transforms along successive axes instead multiplies two CAS kernels
and gives a different transform.

Let $\mathcal H_d$ denote this two-dimensional CAS sum divided by $d$.
For real input, $H=\operatorname{Re}F-\operatorname{Im}F$ when the FFT
uses the same divisor. For complex input $f=a+\mathrm{i} b$, Chirplet
transforms both parts separately and returns
$\mathcal H_d a+\mathrm{i}\mathcal H_d b$.
<!-- /shared -->

<!-- shared:example -->
## Why does adding the two phases matter?

Place a unit impulse at $(1,1)$ on a 4 × 4 grid with its origin at the upper left. Inspect the diagonal bins $(k,k)$. Each coordinate contributes a phase of $\pi k/2$, so the two-dimensional kernel uses a total phase of $\pi k$.

| k | 2D Hartley | Product of 1D kernels |
| --- | --- | --- |
| 0 | 0.250000 | 0.250000 |
| 1 | -0.250000 | 0.250000 |
| 2 | 0.250000 | 0.250000 |
| 3 | -0.250000 | 0.250000 |

At $k=1$, $\operatorname{cas}(\pi)=-1$, but $\operatorname{cas}(\pi/2)$ is 1 on each axis. The unitary normalization divides both results by 4. Taking two successive 1D Hartley transforms would give the wrong sign in this bin.
<!-- /shared -->

## Run the calculation

```js
import { computeFFT2D } from '@nuthatch/math'

const point = Array(16).fill(0)
point[5] = 1
const { real, imag } = computeFFT2D({ rows: 4, cols: 4, real: point })
console.table([0, 1, 2, 3].map(k => {
  const phase = Math.PI * k / 2
  return {
    k, '2D Hartley': real[5 * k] - imag[5 * k],
    'Product of 1D kernels': (Math.cos(phase) + Math.sin(phase)) ** 2 / 4
  }
}))
```

This reference uses the [array FFT](../src/engine.js) and the identity for real inputs. The [2D Hartley operator](../src/operations2d/unary/Hartley2DOp.js) runs on the graphics processor.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=hartley-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-26, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:hartley). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
