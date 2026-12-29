# Constant 2D

<!-- Generated from Chirplet article metadata -->

## Summary

Uniform constant amplitude at every coordinate in the plane.

$$
f(x, y) = A_0
$$

## Parameters

- **Amplitude** ($A_0$) — Constant value everywhere in the plane

## Properties

- Amplitude: $A_0$ everywhere in the plane
- Nonzero constants are not integrable over the whole plane; zero has zero integral
- Separable for either sign: $f(x,y)=A_0\cdot1$
- Invariant to translations, rotations, and scalings
- Fourier transform: $A_0 \cdot \delta[\xi, \eta]$

---

<!-- End generated reference -->

<!-- shared:example -->
## How does doubling the grid width change the zero-frequency coefficient?

Fill an image with the value $-2$ and hold the height at four rows.
Compare the raw zero-frequency coefficient (DC), which sums the image,
with the mean and the unitary coefficient, which divides that sum by
the square root of the sample count.

| Columns | Sum | Mean | Unitary |
| --- | --- | --- | --- |
| 4 | -32 | -2 | -8.000000 |
| 8 | -64 | -2 | -11.313708 |
| 16 | -128 | -2 | -16.000000 |

For eight columns, $4\times8=32$ samples contribute $-64$.
Doubling the width doubles the raw sum and multiplies the unitary
coefficient by $\sqrt 2$. The mean stays at $-2$ throughout. These
finite sums assume unit sample spacing.
<!-- /shared -->

## Run the example

Every phase factor equals one at zero frequency, so a sum suffices to
calculate this coefficient without transforming the other bins.

```js
import { generate2D } from '@nuthatch/math/generate2d'

console.table([4, 8, 16].map(Columns => {
  const { real } = generate2D({
    type: 'constant2d', rows: 4, cols: Columns, params: { amplitude: -2 }
  })
  const Sum = real.reduce((s, a) => s + a, 0)
  return { Columns, Sum, Mean: Sum / real.length, Unitary: Sum / Math.sqrt(real.length) }
}))
```

<!-- shared:definition -->
## Standard Form

$$
f(x, y) = A_0
$$

The constant function produces uniform amplitude $A_0$ at every coordinate $(x, y)$ in the plane.

## Key Properties

For $A_0\ne0$, support is the whole plane and total squared-magnitude energy
is infinite. The whole-plane integral diverges positively for $A_0\gt0$ and
negatively for $A_0\lt0$. At $A_0=0$, the function has empty support, zero integral
and zero energy. Its domain is still the whole plane.

A constant is unchanged by translation, rotation or nonsingular coordinate
scaling. It is separable for either sign of amplitude. Choose the horizontal
factor $A_0$ and vertical factor 1. No square root of a negative amplitude is
needed. The amplitude must be finite. Its default is 1.

## Fourier Transform

With the continuous Fourier convention $e^{-2\pi\mathrm{i}(x\xi+y\eta)}$,
the transform is a distribution, a scaled 2D Dirac impulse.

```math
\mathcal{F}\{A_0\} = A_0 \cdot \delta[\xi, \eta]
```

A constant signal in space (zero frequency content everywhere except DC) transforms to a single spike at the origin of the frequency domain. This is the 2D extension of the fundamental Fourier pair relating constants and impulses.

For a sampled $N_x\times N_y$ constant array, the unnormalized DFT has DC
coefficient $N_xN_yA_0$ and zero at every other bin (up to numerical rounding).
FFT normalization scales this coefficient. Centering moves the DC bin without
changing its value. This finite-array statement differs from the continuous
Dirac distribution above.
<!-- /shared -->

See the [Constant 2D implementation](../src/signals/generators2d/impulses.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=constant2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:constant2d). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
