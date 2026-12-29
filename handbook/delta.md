# Delta

<!-- Generated from Chirplet article metadata -->

## Summary

An in-bounds impulse places $A_0$ at one sample, drawn as an arrow. Its continuous mathematical counterpart is the Dirac delta.

```math
f[n] = A_0\,\delta_{n,n_0},\qquad n_0=\operatorname{round}(x_0)
```

## Parameters

- **Amplitude** ($A_0$) — Value of the occupied sample; also its signed arrow height
- **Center** ($x_0$) — Impulse position, rounded to the nearest integer sample coordinate

## Properties

- One nonzero sample when the center is in bounds and the amplitude is nonzero
- Sample sum $A_0$ and energy $|A_0|^2$ for an in-bounds impulse
- In bounds, discrete sifting: $\sum_n g[n] A_0\delta_{n,n_0}=A_0g[n_0]$
- An in-bounds impulse has flat DFT magnitude; for nonzero amplitude, position determines phase

---

<!-- End generated reference -->

<!-- shared:example -->
## Where does an impulse halfway between two samples go?

Place an impulse of weight 2 at $-1.5$ on a grid of 16 samples
centered at zero. The grid has points at $-2$ and $-1$. Both lie
half a sample from the requested position.

| Position | Value |
| --- | --- |
| -3 | 0 |
| -2 | 0 |
| -1 | 2 |
| 0 | 0 |
| 1 | 0 |

A tie goes to the larger integer, $-1$. That sample receives the
full weight. The values sum to 2 and their weighted sum of positions
is $(-1)\cdot2=-2$. Dividing the latter by the total weight recovers
the sampled position $-1$.
<!-- /shared -->

## Calculate the samples

The 16 samples run from -8 to 7. Array index 8 holds the value at $x=0$.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'delta', dimension: 16,
  params: { amplitude: 2, center: -1.5 }
})

console.table([-3, -2, -1, 0, 1].map(x => ({
  Position: x, 'Value': real[8 + x]
})))
```

<!-- shared:sampling -->
## The discrete impulse

$\delta_{n,n_0}$ is 1 at $n=n_0$ and 0 elsewhere. The generator rounds the center to
an integer sample coordinate (halfway ties go toward positive infinity), and
places the signed amplitude $A_0$ there. If that coordinate is outside the
signal grid, all samples are zero.

An arrow at the occupied position denotes this sample. Positive amplitudes point up and negative
amplitudes point down. There is no infinite numerical value. The single sample
is not automatically divided by physical sample spacing to approximate an
integral.

For an in-bounds impulse with an unnormalized forward DFT, every frequency has magnitude $|A_0|$.
Moving the impulse changes phase. Other FFT normalization settings scale the
spectrum uniformly; the chosen coordinate origin also determines its phase.
<!-- /shared -->

<!-- shared:continuous -->
## The continuous Dirac delta

The ideal Dirac delta is a **distribution**, defined through integration:

```math
\int g(x) A_0\delta(x-x_0)\,dx=A_0g(x_0).
```

Its weight is $A_0$; it has no ordinary finite pointwise height. For an ideal
delta, an arrow's height conventionally represents this weight, rather than a
function value.

It is even, $\delta(-x)=\delta(x)$. For nonzero $b$,

$$
\delta(x/b)=|b|\delta(x).
$$

Thus the integral of $\delta(x/b)$ is $|b|$, **not** 1. Divide by $|b|$ to obtain
a unit-weight scaled impulse. The distributional derivative of the ideal unit
step is $\delta(x)$; a finite-difference derivative of sampled Step values need
not produce a single sampled impulse.
<!-- /shared -->

<!-- shared:fourier -->
## Continuous Fourier transform

With frequency in cycles per unit,

```math
\mathcal F\{A_0\delta(x-x_0)\}
=A_0 e^{-2\pi\mathrm{i}\xi x_0}.
```

At $x_0=0$ this is the constant $A_0$. Conversely, a constant on the whole real
line transforms to a delta at zero frequency. Finite arrays use the DFT version
of this relationship, with its selected normalization.

## Unit-weight limits

In the distributional sense,

$$
\delta(x)=\lim_{b\to0^+}\frac1b\operatorname{RECT}(x/b)
=\lim_{b\to0^+}\frac1b\operatorname{TRI}(x/b).
$$

Both approximating functions have integral 1. These are continuous limits,
not instructions to shrink a shape below the resolution of a fixed pixel grid.
Use Delta when a discrete impulse is intended.
<!-- /shared -->

## How to check the calculation

The [delta generator](../src/signals/generators/impulses.js) rounds the [center coordinate](../src/signals/generators/impulseParameters.js)
before locating the sample. Try changing the center to $-1.51$.
The weight moves to $-2$. With zero-based coordinates both rounded
positions fall outside the 16-sample array, which then contains only zeros.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=delta) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:delta). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
