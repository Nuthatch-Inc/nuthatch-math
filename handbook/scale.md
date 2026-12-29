# Scaling complex samples

<!-- Generated from Chirplet article metadata -->

## Summary

Scale multiplies every sample or pixel by the same number. A complex multiplier can change both the magnitude and the phase of a signal.

$$
g[x] = c f[x]
$$

## Parameters

- **Real part of multiplier** ($c_{\text{re}}$) — In Operator 1D, this is the real part of the number that multiplies the entire sample.
- **Imaginary part of multiplier** ($c_{\text{im}}$) — In Operator 1D, set this to 1 and the real part to 0 to turn each nonzero value a quarter turn counterclockwise.

## Properties

- A multiplier of 1 leaves the signal unchanged.
- Multiplication by −1 reverses the sign of both parts of each sample.
- Multiplication by zero gives zero for every finite input.

---

<!-- End generated reference -->

Multiplying a complex signal by a constant can change both its
amplitude and its phase. The factor applies at every sample.

<!-- shared:definition -->
## How the two parts combine

Write the input as $a+\mathrm{i} b$ and the multiplier as
$c=u+\mathrm{i} v$. Multiplying gives

$$
(u+\mathrm{i} v)(a+\mathrm{i} b)=(ua-vb)+\mathrm{i}(va+ub).
$$
<!-- /shared -->

<!-- shared:example -->
## How do both parts of a multiplier affect the result?

Multiply $3+4\mathrm{i}$, $0$, $-3-4\mathrm{i}$ and $-4$ by
$1-2\mathrm{i}$. For the first sample, the real part is
$3-(-2)(4)=11$ and the imaginary part is $(-2)(3)+4=-2$.

| Index | Real | Imaginary |
| --- | --- | --- |
| 0 | 11 | -2 |
| 1 | 0 | 0 |
| 2 | -11 | 2 |
| 3 | -4 | 8 |

The first and third samples started as negatives of each other.
Their products still add to zero. The second sample stays at zero.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [3, 0, -3, -4], imag: [4, 0, -4, 0], zeroCentered: false }
const { real, imag } = operate1D({
  operation: 'scale', input, params: { scaleReal: 1, scaleImag: -2 }
})
console.table(Array.from(real, (value, n) => ({
  Index: n, Real: value, Imaginary: imag[n]
})))
```

<!-- shared:effects -->
For a nonzero multiplier and a nonzero input, the magnitude of
the product is $|c|$ times the input magnitude. Its phase is the
sum of the two phases, up to a whole number of turns. A zero
product has no defined phase.

## What changes in the spectrum?

Scale is linear. Multiplying every sample by $c$ also multiplies
every Fourier coefficient by $c$.

```math
\mathcal{F}\{c f\}=c\,\mathcal{F}\{f\}.
```

The signal energy is the sum of its squared magnitudes. Doubling
each magnitude multiplies the energy by four.

$$
\sum_x |c f[x]|^2 = |c|^2 \sum_x |f[x]|^2.
$$

The same rule applies to an image when the sum includes all its
pixels.
<!-- /shared -->

## Check the result

The squared magnitude of the multiplier is 5. The first sample’s
squared magnitude increases from 25 to $11^2+(-2)^2=125$. A zero multiplier
erases every input, so recovering the signal by division requires a
nonzero factor.

See the [implementation](../src/signals/operations/unary/ScaleOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=scale) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:scale). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
