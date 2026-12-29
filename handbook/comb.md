# Comb

<!-- Generated from Chirplet article metadata -->

## Summary

Equally spaced samples of amplitude $A_0$, drawn as arrows. The ideal continuous counterpart is a normalized Dirac comb.

$$
\frac{A_0}{b_0}\operatorname{COMB}\left[\frac{x-x_0}{b_0}\right] = A_0\sum_{k\in\mathbb Z}\delta(x-x_0-kb_0),\quad b_0>0
$$

## Parameters

- **Amplitude** ($A_0$) — Signed value of each occupied sample; weight of each impulse in the ideal continuous model
- **Center** ($x_0$) — Position of the central impulse, rounded to an integer sample coordinate
- **Spacing** ($b_0$) — Distance between impulses; rounded to an integer sample spacing, at least 1

## Properties

- Periodic with period $b_0$
- Even symmetry of the ideal comb about its center: $f(x_0+t)=f(x_0-t)$
- Finite visible grid; ideal comb extends indefinitely
- Ideal signed area per period: $A_0$
- Scaling: $\text{COMB}[x/b] = |b| \sum_{n=-\infty}^{+\infty} \delta[x - nb]$

---

<!-- End generated reference -->

<!-- shared:example -->
## Where do the teeth of a shifted comb land?

Set the center to 1, the spacing to 3 and each impulse weight to 2.
Start at 1 and take steps of three samples to the left and right.

| Position | Value |
| --- | --- |
| -4 | 0 |
| -3 | 0 |
| -2 | 2 |
| -1 | 0 |
| 0 | 0 |
| 1 | 2 |
| 2 | 0 |
| 3 | 0 |
| 4 | 2 |

Subtracting 1 from each occupied position gives a multiple of 3.
On the full grid from $-4$ to 4 the three weights add to 6. The next
positions would be $-5$ and 7. Both fall outside the array.
<!-- /shared -->

## Calculate the samples

The 9 samples run from -4 to 4. Array index 4 holds the value at $x=0$.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'comb', dimension: 9,
  params: { amplitude: 2, center: 1, width: 3 }
})

console.table([-4, -3, -2, -1, 0, 1, 2, 3, 4].map(x => ({
  Position: x, 'Value': real[4 + x]
})))
```

<!-- shared:definition -->
## Definition

$$
\text{COMB}[x] \equiv \sum_{n=-\infty}^{+\infty} \delta[x - n]
$$

Delta functions are located at all integer values of $x$.

## Scaled and Translated Form

For nonzero $b_0$ and center $x_0$, the spacing is $|b_0|$:

$$
\text{COMB}\left[\frac{x - x_0}{b_0}\right] = |b_0| \sum_{n=-\infty}^{+\infty} \delta[x - x_0 - n \cdot b_0]
$$

For unit-area deltas with spacing $b_0$:

$$
\frac{1}{|b_0|} \text{COMB}\left[\frac{x - x_0}{b_0}\right] = \sum_{n=-\infty}^{+\infty} \delta[x - x_0 - n \cdot b_0]
$$
<!-- /shared -->

<!-- shared:sampling -->
## Sampling Property

For $b_0>0$, multiplying a function by a normalized COMB samples it at regular intervals:

$$
f[x] \cdot \frac{1}{b_0} \text{COMB}\left[\frac{x}{b_0}\right] = \sum_{n=-\infty}^{+\infty} f[n \cdot b_0] \cdot \delta[x - n \cdot b_0]
$$

The result is a set of weighted delta functions where each weight equals the function value at that sample point.

## Key Properties

For $b_0>0$, the COMB function has **infinite support** and is **periodic** with period $b_0$. It has **even symmetry** about its center. The normalized form $(A_0/b_0)\operatorname{COMB}[(x-x_0)/b_0]$ has one impulse of weight $A_0$ per period.

The **scaling property** of the COMB is subtle: $\text{COMB}[x/b] = |b| \sum_{n=-\infty}^{+\infty} \delta[x - nb]$. Compressing the argument spreads out the deltas (larger spacing) and scales their amplitudes by $|b|$.
<!-- /shared -->

<!-- shared:fourier -->
## Fourier Transform

The unit comb is its own Fourier transform when frequency is in cycles per coordinate unit.

```math
\mathcal{F}\left\{ \text{COMB}[x] \right\} = \text{COMB}[\xi]
```

With scaling, a COMB with spacing $b_0$ transforms to a COMB with spacing $1/b_0$:

```math
\mathcal{F}\left\{ \text{COMB}\left[\frac{x}{b_0}\right] \right\} = |b_0| \cdot \text{COMB}[b_0 \xi]
```

For $b_0>0$, the normalized, translated comb with impulse weight $A_0$ has transform

```math
\mathcal F\left\{A_0\sum_k\delta(x-x_0-kb_0)\right\}
=\frac{A_0}{b_0}\sum_\ell e^{-2\pi\mathrm{i}\ell x_0/b_0}\delta(\xi-\ell/b_0).
```

This reciprocal-spacing property is the mathematical foundation of the **Nyquist sampling theorem**. Sampling in the time/space domain (multiplication by a COMB) causes replication in the frequency domain (convolution with a COMB). The sample spacing determines how far apart the spectral replicas are—too coarse a sampling causes them to overlap (aliasing).

## Applications

- **Sampling**: Converting continuous signals to discrete sequences
- **Periodic replication**: Creating periodic functions via convolution
- **Diffraction gratings**: Modeling equally-spaced slits
- **Crystal lattices**: Describing atomic positions in crystallography
- **Digital-to-analog conversion**: Reconstruction from samples
<!-- /shared -->

## How to check the calculation

The [comb generator](../src/signals/generators/impulses.js) rounds the center and spacing separately
to the nearest integers, taking ties toward positive infinity. As a check,
change *width* to 2.5. The rounded spacing remains 3, so the result is
unchanged. A spacing that rounds to zero produces an empty comb.
The continuous scaling law requires nonzero spacing.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=comb) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:comb). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
