# Real powers of complex samples

<!-- Generated from Chirplet article metadata -->

## Summary

Power raises every sample or pixel to the same real exponent. A fractional exponent can give a complex result even when the input is real.

$$
g[x]=(f[x])^n
$$

## Parameters

- **Exponent** ($n$) — Enter a real number. Use 2 to square each sample, 0.5 for a square root or −1 for a reciprocal.

## Properties

- With exponent 1, every sample keeps its original value.
- A fractional power of a negative real number can have a nonzero imaginary part.
- For a complex input, squaring the sample and squaring its magnitude can give different answers.

---

<!-- End generated reference -->

A real exponent can change both the length and the direction of a
complex number. Fractional powers require a rule for choosing the angle.

<!-- shared:definition -->
## How Power chooses an angle

For a positive integer $n$, $z^n$ is the product of $n$ copies of $z$.
For any real exponent $n$ and
nonzero complex sample $z$, the principal power is

$$
z^n=|z|^n e^{\mathrm{i} n\arg(z)}.
$$

The magnitude becomes $|z|^n$. The angle becomes $n$ times the starting
angle, measured in radians. For $-4$ the starting angle is $\pi$.
A square root halves the angle to $\pi/2$. A fourth root divides it
by 4, giving $\pi/4$. This explains why the real and imaginary parts
of the principal fourth root are equal.

**Power** chooses the starting angle in $(-\pi,\pi]$. On the negative
real axis it uses $+\pi$ even if the imaginary part is stored as negative
zero. Just below that axis the starting angle is close to $-\pi$.
The negative real axis is the *branch cut*. The chosen angle jumps
as you cross it. A tiny change in the imaginary part can put two
otherwise similar samples on opposite sides of the cut.
Their principal square roots can have opposite imaginary signs.

For this reason, combining exponents can change a result. For example,
$\sqrt{(-4)^2}=4$, while $(-4)^{2\cdot 0.5}=-4$.
<!-- /shared -->

<!-- shared:example -->
## Why does the cube root of a negative number have a positive real part here?

Compare the principal cube roots of $8$, $-8$ and $-8\mathrm{i}$.
All three lengths become $\sqrt[3]{8}=2$. The input angles are
$0,\pi,-\pi/2$, so the chosen output angles are $0,\pi/3,-\pi/6$.

| Index | Real | Imaginary |
| --- | --- | --- |
| 0 | 2.000000 | 0 |
| 1 | 1.000000 | 1.732051 |
| 2 | 1.732051 | -1.000000 |

The principal root at index 1 is $1+\sqrt{3}\mathrm{i}$.
The real root $-2$ also cubes to $-8$. Its angle $\pi$ would require
starting from $3\pi$ before dividing by three, outside the chosen range.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [8, -8, 0], imag: [0, 0, -8] }
const { real, imag } = operate1D({
  operation: 'power', input, params: { n: 1 / 3 }
})
console.table(Array.from(real, (value, n) => ({
  Index: n, Real: value, Imaginary: imag[n]
})))
```

## Check the result

Cube each output to recover the input up to rounding. In particular,
$(1+\sqrt{3}\mathrm{i})^2=-2+2\sqrt{3}\mathrm{i}$, whose product with
the root is $-8$. The exponent is a floating-point approximation to
one third. At zero the operation uses $0^0=1$ and marks negative powers
with positive infinity.

See the [implementation](../src/signals/operations/unary/PowerOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=power) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Power)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:power). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

[Documentation of code correctness (2D operators, Power)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:power). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
