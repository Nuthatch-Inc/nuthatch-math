# Reciprocals of complex samples

<!-- Generated from Chirplet article metadata -->

## Summary

Invert returns the complex reciprocal of each nonzero sample or pixel. At zero, where the reciprocal is undefined, Chirplet returns zero.

```math
\operatorname{inv}(f) =
\begin{cases}
  \bar f/|f|^2 & f\ne 0\\ 0 & f=0
\end{cases}
```

## Properties

- **Self-inverse**: $1/(1/f)=f$ for nonzero samples, subject to numeric range and rounding.
- **Nonlinear**: Inversion can generate harmonics.
- **Zero input**. Chirplet returns zero where the mathematical reciprocal is undefined.
- **Reverses phase**: A complex phase becomes its negative; a real nonzero sample keeps its sign.

---

<!-- End generated reference -->

Inversion finds the number that multiplies a nonzero sample to give
1. The operation assigns zero at an exact zero, where the mathematical
reciprocal is undefined.

<!-- shared:example -->
## How do the signs change in a reciprocal?

Take $3+4\mathrm{i}$, $0$, $-3-4\mathrm{i}$ and $-4$ in order.
The last two columns give the components of the result at each index.

| Index | Real | Imaginary |
| --- | --- | --- |
| 0 | 0.12 | -0.16 |
| 1 | 0 | 0 |
| 2 | -0.12 | 0.16 |
| 3 | -0.25 | 0 |

At index 0, multiply the numerator and denominator of the reciprocal
by the complex conjugate $3-4\mathrm{i}$. The denominator becomes
$3^2+4^2=25$, so the result is $(3-4\mathrm{i})/25$. At index 1 the zero output is a
convention. At index 3 the negative real reciprocal stays negative.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [3, 0, -3, -4], imag: [4, 0, -4, 0], zeroCentered: false }
const { real, imag } = operate1D({ operation: 'invert', input })
console.table(Array.from(real, (value, n) => ({
  Index: n, Real: value, Imaginary: imag[n]
})))
```

<!-- shared:definition -->
## Mathematical Definition

For a nonzero complex sample $f=a+\mathrm{i} b$, multiply by the conjugate
to obtain the real and imaginary parts of the reciprocal.

$$
\frac{1}{f}=\frac{a-\mathrm{i} b}{a^2+b^2}
$$

In polar form, inversion replaces the magnitude with its reciprocal and
changes the sign of the phase.

```math
\frac{1}{f}=\frac{1}{|f|}\,e^{-\mathrm{i}\arg(f)}
```
<!-- /shared -->

<!-- shared:limits -->
## Very small inputs

Invert tests for exactly zero. A small nonzero input can have a reciprocal
too large to store. Rounding can also turn a very small value into zero
before the operation receives it. The 2D graphics processor uses single
precision, while the 1D calculation uses double precision.
<!-- /shared -->

## Check the result

Multiply $3+4\mathrm{i}$ by $0.12-0.16\mathrm{i}$.
The real part is $0.36+0.64=1$ and the imaginary part is
$-0.48+0.48=0$. [Division](divide.md) with a positive denominator floor
can yield a different result near zero.

See the [implementation](../src/signals/operations/unary/InvertOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=invert) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Invert)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:invert). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

[Documentation of code correctness (2D operators, Invert)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:invert). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
