# Euler’s gamma function

<!-- Generated from Chirplet article metadata -->

## Summary

The gamma function extends the factorial to noninteger arguments. At a positive integer $n$, its value is $(n-1)!$. Chirplet evaluates the function at the real part of each sample. It is undefined at zero and the negative integers.

$$
g[x] = \Gamma(\operatorname{Re}(f[x]))
$$

---

<!-- End generated reference -->

The gamma function connects factorials at successive integers and
takes values between them. It has poles at zero and at the negative
integers. The operation uses the real part of each sample.

<!-- shared:definition -->
## Calculate a factorial

For a positive argument $u$, the gamma function has the integral representation

```math
\Gamma(u)=\int_0^\infty t^{u-1}e^{-t}\,dt.
```

The recurrence $\Gamma(u+1)=u\Gamma(u)$ also gives values at negative nonintegers. For whole numbers $n\geq 0$, $\Gamma(n+1)=n!$.
<!-- /shared -->

<!-- shared:example -->
## How do you move from one half-integer to the next?

In the integral for $\Gamma(1/2)$, put $t=s^2$. This gives
$`2\int_0^\infty e^{-s^2}\,ds=\sqrt{\pi}`$. Starting there, use the
recurrence to find the neighboring half-integer values.

| Argument | Gamma |
| --- | --- |
| -0.5 | -3.544908 |
| 0.5 | 1.772454 |
| 1.5 | 0.886227 |
| 2.5 | 1.329340 |

Stepping forward multiplies $\sqrt{\pi}$ by $1/2$ and then by
$3/2$. To step back, solve $\Gamma(1/2)=(-1/2)\Gamma(-1/2)$.
The negative value in the first row is $-2\sqrt{\pi}$.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [-0.5, 0.5, 1.5, 2.5] }
const { real } = operate1D({ operation: 'gamma', input })
console.table(Array.from(real, (value, n) => ({
  Argument: input.real[n], Gamma: value
})))
```

## Check the result

As a check at integers, the integral gives $\Gamma(1)=1$.
The recurrence gives $\Gamma(6)=5!=120$. Large positive arguments can
overflow and a pole gives a nonfinite result. For the relative rate
of change see [Digamma](digamma.md).

See the [implementation](../src/signals/operations/unary/GammaOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=gamma) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:gamma). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
