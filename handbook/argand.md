# Argand Diagram

<!-- Generated from Chirplet article metadata -->

## Summary

Plots each complex sample by its real and imaginary coordinates, with playback showing their order.

---

<!-- End generated reference -->

<!-- shared:principle -->
An Argand diagram places a complex number $z=a+\mathrm{i} b$ at the point $(a,b)$.
The horizontal axis is its real part; the vertical axis is its imaginary part.
Positive imaginary values point upwards. Equal distances along the two axes
represent equal changes in value.

A line from the origin to the point is a **phasor**. Its length is the magnitude,
and its angle from the positive real axis is the phase.

```math
\begin{gathered}
|z|=\sqrt{a^2+b^2}\\ \theta=\operatorname{atan2}(b,a)\\ z=|z|e^{\mathrm{i}\theta}
\end{gathered}
```
<!-- /shared -->

<!-- shared:example -->
## What does a quarter turn preserve?

A point starts at real part 3 and imaginary part 4. Multiplying by the imaginary unit rotates the point counterclockwise by a quarter turn. The first column counts the number of turns of 90°.

| Turns | Real | Imaginary | Radius |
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
for (let Turns = 0; Turns < 4; Turns++) {
  const Real = input.real[0], Imaginary = input.imag[0]
  rows.push({ Turns, Real, Imaginary, Radius: Math.hypot(Real, Imaginary) })
  input = operate1D({ operation: 'scale', input, params: { scaleReal: 0, scaleImag: 1 } })
}
console.table(rows)
```

The [complex scale operation](../src/signals/operations/unary/ScaleOp.js) multiplies the sample by a number with real part 0 and imaginary part 1. A multiplier with magnitude different from 1 would also change the radius.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=argand) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#handbook:argand). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
