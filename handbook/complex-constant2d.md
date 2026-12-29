# Complex Constant 2D

<!-- Generated from Chirplet article metadata -->

## Summary

A constant complex-valued function representing a fixed point in the complex plane across all coordinates.

$$
f(x, y) = A_0 + \mathrm{i} \cdot A_1
$$

## Parameters

- **Real Part** ($A_0$) — Real component of the constant
- **Imaginary Part** ($A_1$) — Imaginary component of the constant

## Properties

- Constant magnitude: $|f| = \sqrt{A_0^2 + A_1^2}$ everywhere
- Constant phase: $\angle f = \operatorname{atan2}(A_1,A_0)$ for a nonzero constant
- Invariant to translations, rotations, and scalings
- Fourier transform: complex delta at origin

---

<!-- End generated reference -->

<!-- shared:example -->
## Can two constant fields have equal magnitude and different phases?

Set each component to a fixed value over the entire grid. Change the
sign of one component at a time. The table gives the magnitude and
phase of any sample in each field.

| Real | Imaginary | Magnitude | Radians |
| --- | --- | --- | --- |
| 3 | -4 | 5.000000 | -0.927295 |
| 3 | 4 | 5.000000 | 0.927295 |
| -3 | 4 | 5.000000 | 2.214297 |
| -3 | -4 | 5.000000 | -2.214297 |

The magnitude is the length of the vector from the origin to the pair
of components, $\sqrt{3^2+4^2}=5$. Changing the imaginary sign reflects
the vector across the real axis. Changing both signs turns it by
$\pi$ radians. The angle of the zero vector is undefined.
<!-- /shared -->

## Run the example

The [polar conversion](../src/complex.js) returns one magnitude and one
angle per sample. Here the first sample represents the whole field.

```js
import { generate2D } from '@nuthatch/math/generate2d'
import { toPolar } from '@nuthatch/math/complex'

const pairs = [[3, -4], [3, 4], [-3, 4], [-3, -4]]
console.table(pairs.map(([Real, Imaginary]) => {
  const field = generate2D({
    type: 'complex-constant2d', rows: 2, cols: 3,
    params: { amplitudeReal: Real, amplitudeImag: Imaginary }
  })
  const { magnitude, phase } = toPolar(field)
  return { Real, Imaginary, Magnitude: magnitude[0], Radians: phase[0] }
}))
```

<!-- shared:definition -->
## General Form

$$
f(x, y) = A_0 + \mathrm{i} \cdot A_1
$$

The complex constant produces a uniform complex value at every coordinate $(x, y)$.
<!-- /shared -->

<!-- shared:phase -->
## Magnitude and Phase

$$
|f| = \sqrt{A_0^2 + A_1^2}, \quad \angle f = \operatorname{atan2}(A_1,A_0)
$$

For a nonzero constant, magnitude and phase are constant across the entire domain. The two-argument
arctangent preserves the quadrant. Phase is mathematically undefined when both
components are zero.

Both components must be finite. Defaults are $A_0=1$ and $A_1=0$.
<!-- /shared -->

<!-- shared:spectrum -->
For a nonzero constant, support is the whole plane and total energy is infinite.
For the zero constant, support is empty and energy is zero. A nonzero complex
constant has no finite whole-plane integral.

## Fourier Transform

```math
\mathcal{F}\{A_0 + \mathrm{i} A_1\} = (A_0 + \mathrm{i} A_1) \cdot \delta[\xi, \eta]
```

This is a distributional Fourier transform with kernel
$e^{-2\pi\mathrm{i}(x\xi+y\eta)}$. All spectral content is at DC.

For an $N_x\times N_y$ sampled array, the unnormalized DFT has coefficient
$N_xN_y(A_0+\mathrm{i} A_1)$ at DC and zero at the other bins, up to numerical
rounding. FFT normalization scales the coefficient. Frequency centering only
changes its array position.
<!-- /shared -->

See the [Complex Constant 2D implementation](../src/signals/generators2d/impulses.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=complex-constant2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:complex-constant2d). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
