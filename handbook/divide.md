# Division with a denominator floor

<!-- Generated from Chirplet article metadata -->

## Summary

Pointwise complex division with a positive floor on the denominator's squared magnitude.

```math
D_\epsilon(f,g)[n]=\frac{f[n]\,\overline{g[n]}}{\max(|g[n]|^2,\epsilon)}
```

## Parameters

- **Epsilon** ($\epsilon$) — The smallest value Chirplet uses for |g|² in the formula. Enter a positive number.

## Properties

- **Order matters**: Division is neither commutative nor associative.
- **Ordinary quotient**: Equals $f/g$ wherever $|g|^2 \geq \epsilon$.
- **Near-zero suppression**: Below the floor, halving the denominator's magnitude halves the output magnitude if the numerator stays fixed.
- **Zero denominator**: Maps to zero for finite input values.

---

<!-- End generated reference -->

How should a ratio behave when the reference signal almost vanishes?
A positive floor $\epsilon$ limits the amplification near a zero by
changing the denominator in the complex division formula.

<!-- shared:definition -->
## Complex Division and the Floor

Writing $f=a+\mathrm{i} b$ and $g=c+\mathrm{i} d$ gives

$$
D_\epsilon(f,g)=
\frac{(ac+bd)+\mathrm{i}(bc-ad)}{\max(c^2+d^2,\epsilon)}.
$$

For $|g|\geq\sqrt{\epsilon}$ this is the ordinary complex quotient $f/g$.
For $|g|\lt\sqrt{\epsilon}$ it is $f\bar g/\epsilon$, approaching zero as
$g$ approaches zero. With the default $\epsilon=10^{-10}$, the transition
is at $|g|=10^{-5}$.

For example, $(3+4\mathrm{i})/(1-2\mathrm{i})=-1+2\mathrm{i}$ with the default
floor. Multiplying that result by $1-2\mathrm{i}$ recovers $3+4\mathrm{i}$.

Now try $f=1$ and $g=10^{-6}$. The squared magnitude $10^{-12}$ is
below the default floor, so the result is $10^{-6}/10^{-10}=10^4$.
The ordinary reciprocal would be $10^6$. If you change $g$ to
$-10^{-6}$, the result changes sign. For complex inputs with nonzero
magnitudes, the phase of the result is the phase of $f$ minus the phase
of $g$, up to a whole number of turns.

For finite inputs, the operation returns zero when either input is zero.
This choice gives a defined output at every zero in the denominator.
Ordinary division by zero remains undefined.

The floor also changes what happens when you divide a signal by itself.
The result is 1 where $|f|^2\geq\epsilon$ and $|f|^2/\epsilon$ elsewhere.
Dividing by 1 preserves a nonzero value only when $\epsilon\leq1$.
<!-- /shared -->

<!-- shared:example -->
## Where does the gain stop increasing?

Divide 1 by each real value $g$ below, using $\epsilon=0.25$ so the
transition is easy to see. Compare $g^2$ with the floor before dividing.

| Reference | Squared | Output |
| --- | --- | --- |
| 1 | 1 | 1 |
| 0.5 | 0.25 | 2 |
| 0.25 | 0.0625 | 1 |
| 0 | 0 | 0 |
| -0.25 | 0.0625 | -1 |

The gain peaks at $|g|=\sqrt{0.25}=0.5$. On the near side of that
point the output is $g/0.25$, so halving $g$ from 0.5 to 0.25 also halves
the output.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [1, 1, 1, 1, 1] }
const secondInput = { real: [1, 0.5, 0.25, 0, -0.25] }
const { real } = operate1D({
  operation: 'divide', input, secondInput, params: { epsilon: 0.25 }
})
console.table(Array.from(real, (value, n) => ({
  Reference: secondInput.real[n], Squared: secondInput.real[n] ** 2,
  Output: value
})))
```

## Check the result

For a fixed numerator the magnitude cannot exceed
$|f|/\sqrt{\epsilon}$ in exact arithmetic. The table reaches that bound
at 2. Multiplying by the reference recovers the numerator only above or
at the transition, apart from a zero numerator.

See the [implementation](../src/signals/operations/binary/DivideOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=divide) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Divide)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:binary:divide). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

[Documentation of code correctness (2D operators, Divide)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:binary:divide). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
