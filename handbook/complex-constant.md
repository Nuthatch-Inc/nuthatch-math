# Complex Constant

<!-- Generated from Chirplet article metadata -->

## Summary

A constant complex-valued function representing a fixed point in the complex plane across all $x$.

$$
A_0 + \mathrm{i} \cdot A_1
$$

## Parameters

- **Real Part** ($A_0$) — Real component of the constant (horizontal position in complex plane)
- **Imaginary Part** ($A_1$) — Imaginary component of the constant (vertical position in complex plane)

## Properties

- Constant magnitude: $|f[x]| = \sqrt{A_0^2 + A_1^2}$ for all $x$
- Constant phase: $\angle f[x] = \operatorname{atan2}(A_1,A_0)$ for a nonzero constant
- Real part: $`\Re\{f[x]\} = A_0`$
- Imaginary part: $`\Im\{f[x]\} = A_1`$
- Invariant under translation and scaling
- Fourier transform: delta function at $\xi = 0$ with complex amplitude

---

<!-- End generated reference -->

<!-- shared:example -->
## What changes when the imaginary component is negative?

Set the real part to 3 and the imaginary part to $-4$.
Every sample represents the point $(3,-4)$ in the complex plane.
The table gives its distance from the origin and angle measured
counterclockwise from the positive real axis.

| Position | Real | Imaginary | Magnitude | Radians |
| --- | --- | --- | --- | --- |
| 0 | 3 | -4 | 5 | -0.927295 |
| 1 | 3 | -4 | 5 | -0.927295 |
| 2 | 3 | -4 | 5 | -0.927295 |

The distance is $\sqrt{3^2+(-4)^2}=5$. The point lies below
the real axis, so its principal angle is negative, about $-0.9273$
radians. Changing the imaginary part to 4 reflects the point across
the real axis. The angle changes sign and the distance stays 5.
<!-- /shared -->

## Calculate the samples

The two-argument arctangent takes the imaginary coordinate first. It uses both signs to select the quadrant.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real, imag } = generate1D({
  type: 'complex-constant', dimension: 3, zeroCentered: false,
  params: { amplitudeReal: 3, amplitudeImag: -4 }
})

console.table([0, 1, 2].map(x => ({
  Position: x, Real: real[x], Imaginary: imag[x],
  Magnitude: Math.hypot(real[x], imag[x]),
  Radians: Math.atan2(imag[x], real[x])
})))
```

<!-- shared:definition -->
## General Form

$$
f[x] = A_0 + \mathrm{i} \cdot A_1
$$

The complex constant represents a single fixed point in the complex plane.
The two parameters specify its signed real and imaginary components. Neither
component changes with $x$; a real constant is the special case $A_1=0$.
<!-- /shared -->

<!-- shared:polar -->
## Magnitude and Phase Representation

The complex constant can also be expressed in polar form:

$$
f[x] = |A| \cdot e^{\mathrm{i}\phi}
$$

where:

- Magnitude: $|A| = \sqrt{A_0^2 + A_1^2}$
- Phase: $\phi = \operatorname{atan2}(A_1,A_0)$

The two-argument arctangent selects the correct quadrant, including points on the
imaginary axis. Phase is mathematically undefined when both components are zero.

## Key Properties

A nonzero complex constant has **infinite support** and infinite whole-line
energy. When both components are zero, support is empty and energy is zero.
Translations and nonzero coordinate scalings leave the constant unchanged.

The function represents a **static phasor**—a point in the complex plane that doesn't rotate or change magnitude as $x$ varies. This contrasts with the complex exponential, which traces a circle in the complex plane.
<!-- /shared -->

<!-- shared:fourier -->
## Fourier Transform

The Fourier transform of a complex constant is a delta function at DC (zero frequency) with complex amplitude:

```math
\mathcal{F}\{A_0 + \mathrm{i} \cdot A_1\} = (A_0 + \mathrm{i} \cdot A_1) \cdot \delta[\xi]
```

All spectral content concentrates at zero frequency, with the complex amplitude encoding both the magnitude and phase of the DC component.

This is a distributional transform using $e^{-2\pi\mathrm{i}\xi x}$.
For a finite array of $N$ constant samples, the unnormalized forward DFT instead
has the single coefficient $N(A_0+\mathrm{i} A_1)$ at DC. Forward normalization
by $N$ or $\sqrt N$ divides that coefficient by the selected divisor. All other
bins vanish, up to floating-point rounding. The zero constant has zero spectrum
and no mathematically defined phase.
<!-- /shared -->

<!-- shared:real -->
## Relationship to Real Constant

When $A_1 = 0$, the complex constant reduces to the real constant:

$$
f[x] = A_0 + \mathrm{i} \cdot 0 = A_0
$$

This is the special case where the constant lies on the real axis of the complex plane.

## Applications

- **Complex DC component**: Represents constant complex offset in signal decomposition
- **Complex bias**: Adds a complex baseline to time-varying signals
- **IQ modulation**: Represents carrier offset in in-phase/quadrature systems
- **Phasor reference**: Provides a fixed reference point for rotating phasors
- **Signal construction**: Combines with complex sinusoids to create offset complex waveforms
- **Complex signal analysis**: Baseline for complex-valued measurements and transfer functions
<!-- /shared -->

## How to check the calculation

The [complex constant generator](../src/signals/generators/kernels.js) fills both channels using
[finite component values](../src/signals/generators/constantParameters.js). Recover the two
components by multiplying the cosine and sine of the angle by 5.
If both components are zero, the magnitude is zero and no geometric
angle is defined, even if a software routine returns a number.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=complex-constant) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:complex-constant). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
