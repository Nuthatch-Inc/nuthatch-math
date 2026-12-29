# Delta Pair (Odd)

<!-- Generated from Chirplet article metadata -->

## Summary

The odd delta pair places two impulses of opposite weight at equal distances from the center. Their signed areas cancel. A finite grid can leave one or both impulses outside the plot.

$$
A_0\delta\left(x-x_0+b_0\right) - A_0\delta\left(x-x_0-b_0\right)
$$

## Parameters

- **Amplitude** ($A_0$) — The impulse at x₀−b₀ has weight A₀. The impulse at x₀+b₀ has weight −A₀.
- **Center** ($x_0$) — Center of antisymmetry between the two deltas
- **Spacing** ($b_0$) — Distance from center to each delta

## Properties

- Odd symmetry about center: antisymmetric function
- The two ideal impulses have a total signed area of $0$.
- Two delta functions at positions $x_0 - b_0$ and $x_0 + b_0$
- For positive spacing: left impulse has weight $+A_0$, right impulse has weight $-A_0$

---

<!-- End generated reference -->

<!-- shared:example -->
## Why does this pair remove a constant background?

Center an odd pair at 0 with amplitude 3 and spacing 2.
The two nonzero samples have equal magnitudes and opposite signs.

| Position | Value |
| --- | --- |
| -3 | 0 |
| -2 | 3 |
| -1 | 0 |
| 0 | 0 |
| 1 | 0 |
| 2 | -3 |
| 3 | 0 |

A constant background of height 5 contributes $3\cdot5$ on the
left and $-3\cdot5$ on the right. Their sum is zero. If the two
background values are 5 and 7 instead, the weighted sum is
$3(5-7)=-6$. The sign tells you which side has the larger value.

These numbers describe a weighted sum with the positive weight on the left. Convolution reverses the pair before forming the sum. With the same two samples, convolution at the center gives $3(7-5)=6$.
<!-- /shared -->

## Calculate the samples

The 16 samples run from -8 to 7. Array index 8 holds the value at $x=0$.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'delta-pair-odd', dimension: 16,
  params: { amplitude: 3, center: 0, width: 2 }
})

console.table([-3, -2, -1, 0, 1, 2, 3].map(x => ({
  Position: x, 'Value': real[8 + x]
})))
```

<!-- shared:definition -->
## Definition

The odd delta pair is defined as:

$$
\delta[x + 1] - \delta[x - 1]
$$

The scaled and translated form:

$$
A_0 \cdot \left( \delta[x - x_0 + b_0] - \delta[x - x_0 - b_0] \right)
$$
<!-- /shared -->

<!-- shared:scaling -->
## Scaling Property

$$
\delta\left[\frac{x+b}{b}\right] - \delta\left[\frac{x-b}{b}\right] = |b| \cdot \left( \delta[x + b] - \delta[x - b] \right)
$$

For $b\ne0$, unit-weight deltas at $\pm b$ satisfy:

$$
\frac{1}{|b|} \left( \delta\left[\frac{x+b}{b}\right] - \delta\left[\frac{x-b}{b}\right] \right) = \delta[x + b] - \delta[x - b]
$$

## Key Properties

The odd delta pair has **odd symmetry** about its center—the two deltas have opposite signs and are positioned equidistant on either side. The **total area is zero** because the positive and negative contributions exactly cancel.

The odd pair gives a central difference. Divide the ideal pair by $2b_0$
and let $b_0\to0^+$. The result approaches $A_0\delta'(x-x_0)$, the
**derivative of a single impulse** of weight $A_0$ at the center.
Differentiating the even pair gives two delta derivatives, one at each
impulse. On the sampled grid, reducing the spacing until it rounds to zero
makes the two contributions cancel.
<!-- /shared -->

<!-- shared:fourier -->
## Fourier Transform

At center zero, the Fourier transform of the ideal odd pair is a purely imaginary sine wave. The sign below follows from using a negative exponent in the forward transform.

```math
\mathcal{F}\left\{A_0 \cdot \left(\delta[x + b_0] - \delta[x - b_0]\right)\right\} = 2\mathrm{i} A_0 \sin[2\pi b_0 \xi]
```

For center $x_0\ne0$, multiply this expression by
$e^{-2\pi\mathrm{i}\xi x_0}$. Symmetry about a shifted center does not imply a
purely real or imaginary spectrum in the original coordinate system.

When the spacing increases, the sine oscillates more rapidly as the frequency changes. The Fourier transform of a sine wave also produces a pair of impulses with opposite weights.

## Applications

- Modeling antisymmetric impulse responses
- Representing dipole sources (electromagnetic, acoustic)
- Describing odd boundary conditions
- Derivative approximations using finite differences
- Phase detection and quadrature signal processing
<!-- /shared -->

## How to check the calculation

The [odd-pair generator](../src/signals/generators/impulses.js) rounds center and spacing separately
with half-integer ties toward positive infinity. A spacing that rounds
to zero cancels both weights at one position. To check truncation,
move the center to 6 on this grid. Only the weight at 4 remains,
so a constant no longer cancels.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=delta-pair-odd) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-29, for readability by GPT-6.3 Astra Max on 2026-12-29, for editing by GPT-6.3 Astra Max on 2026-12-29.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:delta-pair-odd). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-29.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
