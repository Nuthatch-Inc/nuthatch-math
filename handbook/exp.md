# The complex exponential

<!-- Generated from Chirplet article metadata -->

## Summary

For an input with real part $a$ and imaginary part $b$, the complex exponential has magnitude $e^a$ and phase $b$ radians, modulo a full turn.

$$
e^{a+\mathrm{i} b}=e^a(\cos b+\mathrm{i}\sin b)
$$

## Properties

- Every real input gives a positive real exponential in exact arithmetic.
- Increasing the real part by 1 multiplies the output magnitude by $e$.
- Increasing the imaginary part by $2\pi$ turns the output through one full circle.
- The exponential of a sum is a product, $e^{f+g}=e^f e^g$.

---

<!-- End generated reference -->

The exponential $e^{a+\mathrm{i} b}$ separates naturally into a
magnitude $e^a$ and a rotation through an angle $b$ in radians.

<!-- shared:example -->
## How can you turn a sample and then double its magnitude?

Read the real and imaginary parts of the exponent in the two input
columns. The last two columns give the components of the exponential. The entries approximate $\pi/2$, $\ln 2$ and $\ln 10$
where needed.

| Index | Input real | Input imaginary | Real | Imaginary |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 0 |
| 1 | 0 | 1.5707963267948966 | 0.000000 | 1.000000 |
| 2 | 0.6931471805599453 | 1.5707963267948966 | 0.000000 | 2.000000 |
| 3 | 2.302585092994046 | 0 | 10.000000 | 0 |

At index 0 the output is $e^0=1$. At index 1 the imaginary
part of the exponent turns the output through $\pi/2$ onto the
positive imaginary axis. At index 2 the real part changes to $\ln 2$,
doubling the length at the same angle. At index 3 the angle is zero
and the output lies at 10 on the real axis.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = {
  real: [0, 0, Math.LN2, Math.LN10], imag: [0, Math.PI / 2, Math.PI / 2, 0]
}
const { real, imag } = operate1D({ operation: 'exp', input })
console.table(Array.from(real, (value, n) => ({
  Index: n, 'Input real': input.real[n], 'Input imaginary': input.imag[n],
  Real: value, Imaginary: imag[n]
})))
```

<!-- shared:definition -->
## Why the two input components have different effects

For each sample, write the input as $a+\mathrm{i} b$ with real numbers
$a$ and $b$. Euler’s formula gives

$$
e^{\mathrm{i} b}=\cos b+\mathrm{i}\sin b.
$$

The point with those coordinates lies on the unit circle. Multiplying
by $e^a$ sets its distance from the origin. The angle $b$ is measured
in radians. Adding $2\pi$ to $b$ brings the point back to the same place.
Adding $\ln10$ to $a$ multiplies the distance by ten.

For a complex sinusoid, let $b$ increase by the same amount at each
sample. Keep $a$ fixed for a constant magnitude, or decrease it at a
steady rate to make the magnitude decay exponentially.
<!-- /shared -->

<!-- shared:inverse -->
## When does Exponential undo a logarithm?

For a nonzero real or complex input $f$, an unclipped natural logarithm
satisfies $\exp(\ln f)=f$. In the opposite order, the logarithm returns
the principal angle. For example, zero and $2\pi\mathrm{i}$ both have
exponential 1. Taking the logarithm of 1 gives zero, so you cannot tell
which angle you started with.
<!-- /shared -->

## Check the result

For each output, square the components and add. The four squared
lengths are 1, 1, 4 and 100 to rounding precision. The cosine of the
stored approximation to $\pi/2$ can leave a small real component.

See the [implementation](../src/signals/operations/unary/ExpOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=exp) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Exp)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:exp). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

[Documentation of code correctness (2D operators, Exp)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:exp). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
