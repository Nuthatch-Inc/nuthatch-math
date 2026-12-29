# The complex logarithm

<!-- Generated from Chirplet article metadata -->

## Summary

For a nonzero input, the natural logarithm puts the log of the magnitude in the real part and the input angle in the imaginary part. Operator 2D also sets a lower limit on the real part.

$$
\ln f=\ln|f|+\mathrm{i}\arg(f),\qquad f\ne0
$$

## Parameters

- **Base** ($b$) — Operator 1D offers bases e, 10 and 2. Operator 2D always uses the natural logarithm.
- **Floor** ($c$) — In Operator 2D, this is the smallest real part the logarithm can return.

## Properties

- A positive real input has a real logarithm.
- The angle can jump by a full turn as an input crosses the negative real axis.
- Zero has no logarithm. The two Operator apps handle zero differently.

---

<!-- End generated reference -->

For a nonzero complex number $z$, the natural logarithm is
$\ln|z|+\mathrm{i}\arg(z)$. Its real part encodes magnitude and its
imaginary part gives an angle in radians.

<!-- shared:branch -->
## Why the angle can jump

A point just above the negative real axis has an angle near $+\pi$.
A point just below it has an angle near $-\pi$. The **principal phase**
chooses one angle in this range for each sample. The jump between these
two values occurs when the input crosses the negative real axis.
This boundary is called the *branch cut*. At a negative real number the stored
sign of a zero imaginary part can select $+\pi$ or $-\pi$.

For a nonzero input, $\exp(\ln f)=f$ before any clipping. In the other
order, $\ln(\exp f)$ can change the imaginary part of $f$ by a whole
number of turns. For example, $\exp(2\pi\mathrm{i})=1$ and $\ln 1=0$.
<!-- /shared -->

<!-- shared:example -->
## Which part of a logarithm changes during a rotation?

Rotate a point of radius 2 from the positive real axis to the
positive imaginary axis, then to the negative real and negative
imaginary axes. Take the natural logarithm at each position.

| Index | Real | Imaginary |
| --- | --- | --- |
| 0 | 0.693147 | 0 |
| 1 | 0.693147 | 1.570796 |
| 2 | 0.693147 | 3.141593 |
| 3 | 0.693147 | -1.570796 |

Every real part is $\ln2$. The angle increases from 0 to $\pi/2$
and then to $\pi$. The last point has principal angle $-\pi/2$, which
represents the same direction as $3\pi/2$.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [2, 0, -2, 0], imag: [0, 2, 0, -2] }
const { real, imag } = operate1D({ operation: 'log', input, params: { b: 'e' } })
console.table(Array.from(real, (value, n) => ({
  Index: n, Real: value, Imaginary: imag[n]
})))
```

<!-- shared:magnitude -->
## Using logarithms to compare magnitudes

A logarithm compresses a wide range of values. The natural logarithms
of 1, 10 and 1000 are about 0, 2.3 and 6.9. To express a nonzero
amplitude as decibels relative to a positive reference $A$, use

$$
20\log_{10}\left(\frac{|f|}{A}\right)
=\frac{20}{\ln10}\ln\left(\frac{|f|}{A}\right).
$$

For a reference of 1, multiply the real part of an unclipped natural
logarithm by about 8.686.
<!-- /shared -->

## Check the result

Applying [Exponential](exp.md) recovers the original points up
to rounding. For a base of 2 or 10, divide both columns by the natural
logarithm of that base. At zero the 1D operation returns negative infinity
for the real part and a zero placeholder for the imaginary part.

See the [implementation](../src/signals/operations/unary/LogOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=log) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Log)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:log). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

[Documentation of code correctness (2D operators, Log)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:log). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
