# Digamma and the growth of the gamma function

<!-- Generated from Chirplet article metadata -->

## Summary

The digamma function is the ratio of the derivative of the gamma function to the gamma function itself. Chirplet evaluates it at the real part of each sample.

$$
g[n] = \psi(\operatorname{Re}(f[n])), \qquad \psi(x)=\Gamma'(x)/\Gamma(x)
$$

---

<!-- End generated reference -->

The ratio $\psi(x)=\Gamma'(x)/\Gamma(x)$ measures the rate of change
of the gamma function relative to its current value. The operation uses
the real part of each sample.

<!-- shared:definition -->
For positive $x$, digamma is the slope of $\ln\Gamma(x)$ with respect
to $x$. On negative intervals between poles, use $\ln|\Gamma(x)|$.
The operation evaluates the function directly, so the result depends on the
input value alone. Neighboring samples can have any spacing.
<!-- /shared -->

<!-- shared:example -->
## Why do successive differences shrink at the positive integers?

Take the logarithm of $\Gamma(x+1)=x\Gamma(x)$ for $x>0$.
Differentiating gives $\psi(x+1)=\psi(x)+1/x$. Start with
$\psi(1)=-\gamma$, where Euler’s constant $\gamma$ is about 0.577216.

| Argument | Digamma |
| --- | --- |
| 1 | -0.577216 |
| 2 | 0.422784 |
| 3 | 0.922784 |
| 4 | 1.256118 |

The first step adds 1. The next adds $1/2$, then $1/3$.
For example, $\psi(4)=1+1/2+1/3-\gamma$. The added term shrinks
because the denominator grows by one on each step.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [1, 2, 3, 4] }
const { real } = operate1D({ operation: 'digamma', input })
console.table(Array.from(real, (value, n) => ({
  Argument: input.real[n], Digamma: value
})))
```

## Check the result

Subtract each row from the next, allowing for rounding in the last
digit. The recurrence uses a unit change in the argument, regardless
of the positions of the samples in the signal. Zero and negative integers
are poles. See [Gamma](gamma.md) for the integral and recurrence.

See the [implementation](../src/signals/operations/unary/DigammaOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=digamma) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:digamma). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
