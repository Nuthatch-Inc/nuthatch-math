# The principal complex square root

<!-- Generated from Chirplet article metadata -->

## Summary

Square Root gives the principal square root of each sample or pixel. A negative real input has a purely imaginary principal square root.

$$
\sqrt{f[x]}
$$

## Properties

- **Square of the root**: Squaring the principal root recovers the input. For real $f$, $\sqrt{f^2} = |f|$.
- **Real input**: Nonnegative samples give real roots. Negative samples give positive imaginary roots.
- **Complex extension**: For complex $f$, returns principal square root.
- **Nonlinear**: Square root can generate harmonics.

---

<!-- End generated reference -->

A nonzero complex number has two square roots that are negatives of
each other. The principal root follows a consistent choice of angle.

<!-- shared:example -->
## How do you check which root was chosen?

Take $3+4\mathrm{i}$, $0$, $-3-4\mathrm{i}$ and $-4$ in order.
The last two columns give the components of the result at each index.

| Index | Real | Imaginary |
| --- | --- | --- |
| 0 | 2 | 1 |
| 1 | 0 | 0 |
| 2 | 1 | -2 |
| 3 | 0 | 2 |

At index 0, check the answer by squaring $2+\mathrm{i}$. The real
part is $4-1=3$ and the imaginary part is $2(2)(1)=4$.
At index 2, $(1-2\mathrm{i})^2=1-4-4\mathrm{i}=-3-4\mathrm{i}$.
Both roots have positive real parts. At index 3, the positive imaginary
root squares to $-4$.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [3, 0, -3, -4], imag: [4, 0, -4, 0], zeroCentered: false }
const { real, imag } = operate1D({ operation: 'sqrt', input })
console.table(Array.from(real, (value, n) => ({
  Index: n, Real: value, Imaginary: imag[n]
})))
```

<!-- shared:definition -->
## How the principal square root works

For a positive real sample, the principal square root is the positive
root. For zero, it is zero. For a nonzero complex sample $f$, take the
square root of the magnitude and halve the angle.

```math
\sqrt{f}=\sqrt{|f|}\,e^{\mathrm{i}\arg(f)/2},
\qquad -\pi\lt\arg(f)\leq\pi.
```

This choice gives a root with a nonnegative real part. On the negative
real axis the angle is $+\pi$, so the root has angle $+\pi/2$.
The operation follows this rule even if the imaginary part is stored as
negative zero.

## Why can the imaginary part change sign abruptly?

At index 3, imagine changing the imaginary part of $-4$ from a small
positive value to a small negative one. Just above the negative real
axis the angle is close to $+\pi$. The root is close to $2\mathrm{i}$.
Just below the axis the angle is close to $-\pi$. The root is close
to $-2\mathrm{i}$. The negative real axis is the **branch cut**, the
line where the choice of angle makes the principal root jump.

Squaring the chosen root gives the original sample, up to rounding.
Reversing the order can lose the sign. For example, squaring $-4$
gives 16, and the principal square root of 16 is 4.
<!-- /shared -->

## Check the result

Negating any of the nonzero answers leaves its square unchanged.
Use the sign of the real part, then the sign of the imaginary part on
the axis, to distinguish the chosen root. The [square root routine](../src/signals/complexSquareRoot.js)
finds the larger component first to avoid subtracting nearly equal numbers.

See the [implementation](../src/signals/operations/unary/SquareRootOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=sqrt) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Sqrt)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:sqrt). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

[Documentation of code correctness (2D operators, Sqrt)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:sqrt). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
