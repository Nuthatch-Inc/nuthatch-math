# Argand Diagram

<!-- Generated from Chirplet article metadata -->

## Summary

Plots each complex sample by its real and imaginary coordinates, with playback showing their order.

---

<!-- End generated reference -->

<!-- shared:principle -->
An Argand diagram places a complex number $z=a+\mathrm{i} b$ at the point $(a,b)$.
The horizontal axis gives the real part. The vertical axis gives the imaginary part.
Positive imaginary values point upwards. Equal distances along the two axes
represent equal changes in value.

A **phasor** is a vector from the origin to the point. Its length is the
magnitude. For a nonzero vector, the angle measured counterclockwise from
the positive real axis is the phase. The zero vector has no direction,
so its phase is undefined.

```math
\begin{gathered}
|z|=\sqrt{a^2+b^2}\\ \theta=\mathrm{atan2}(b,a)\quad (z\ne0)\\ z=|z|e^{\mathrm{i}\theta}
\end{gathered}
```
<!-- /shared -->

<!-- shared:example -->
## What does a quarter turn preserve?

A point starts at real part 3 and imaginary part 4. Each multiplication by the imaginary unit rotates the point 90° counterclockwise.

| Quarter turns | Real | Imaginary | Radius |
| --- | --- | --- | --- |
| 0 | 3 | 4 | 5 |
| 1 | -4 | 3 | 5 |
| 2 | -3 | -4 | 5 |
| 3 | 4 | -3 | 5 |

A quarter turn sends the coordinates (a, b) to (−b, a). The squared radius is the sum of the same two squares after each turn. The next turn brings the point back to its starting position.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

let input = { real: [3], imag: [4] }
const rows = []
for (let count = 0; count < 4; count++) {
  const Real = input.real[0], Imaginary = input.imag[0]
  rows.push({ 'Quarter turns': count, Real, Imaginary, Radius: Math.hypot(Real, Imaginary) })
  input = operate1D({ operation: 'scale', input, params: { scaleReal: 0, scaleImag: 1 } })
}
console.table(rows)
```

The [complex scale operation](../src/signals/operations/unary/ScaleOp.js) multiplies the sample by a number with real part 0 and imaginary part 1. A multiplier with magnitude different from 1 would also change the radius.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=argand) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-29, for readability by GPT-6.3 Astra Max on 2026-12-29, for editing by GPT-6.3 Astra Max on 2026-12-29.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#handbook:argand). Definition last checked by GPT-6.3 Astra Max on 2026-12-29. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
