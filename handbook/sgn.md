# Component signs and unit phasors

<!-- Generated from Chirplet article metadata -->

## Summary

Sign can report the signs of the real and imaginary parts separately or give the direction of a nonzero complex sample as a unit phasor. Both modes return zero at zero.

```math
\begin{aligned}
\operatorname{sgn}_{\mathrm{comp}}(f)&=\operatorname{sgn}(\Re f)+\mathrm{i}\,\operatorname{sgn}(\Im f)\\ \operatorname{sgn}_{\mathrm{unit}}(f)&=\begin{cases}f/|f|&f\ne0\\0&f=0\end{cases}
\end{aligned}
```

## Parameters

- **Mode** ($mode$) — Component-wise (default) or Unit Phasor (Preserve Phase).

## Properties

- Both modes return zero at zero.
- Both reduce to the ordinary sign function for real input.
- Both are idempotent: applying the same mode twice leaves the result unchanged.

---

<!-- End generated reference -->

Keeping the sign of each coordinate identifies a quadrant. Keeping
the angle identifies a direction within that quadrant.

<!-- shared:definition -->
## Real sign

For a real value $x$, both modes use the ordinary sign convention.

```math
\operatorname{sgn}(x)=\begin{cases}1&x>0\\0&x=0\\-1&x<0.\end{cases}
```

This includes $\operatorname{sgn}(0)=0$. Positive and
negative floating-point zero both represent this zero case.

## Component-wise

For $z=a+\mathrm{i} b$,

```math
\operatorname{sgn}_{\mathrm{comp}}(z)
=\operatorname{sgn}(a)+\mathrm{i}\,\operatorname{sgn}(b).
```

Each channel can return −1, 0 or +1. Together they give nine
possible complex results. Nonzero results have magnitude 1 on the axes or
$\sqrt{2}$ off the axes. This mode generally changes the complex angle. It is
useful for hard limiting and quadrant/polarity information.
<!-- /shared -->

<!-- shared:unit -->
## Unit Phasor (Preserve Phase)

For a nonzero complex sample,

```math
\operatorname{sgn}_{\mathrm{unit}}(z)=\frac{z}{|z|}
=e^{\mathrm{i}\arg(z)}.
```

The result lies on the unit circle at the original angle. Zero maps to zero.
Its phase is undefined. Thus $`z=|z|\operatorname{sgn}_{\mathrm{unit}}(z)`$,
including the zero case. For example, $-2\mathrm{i}$ becomes $-\mathrm{i}$ in
both modes.
<!-- /shared -->

<!-- shared:example -->
## Can different directions have identical component signs?

Compare $-3+4\mathrm{i}$ and $-4+3\mathrm{i}$. Both lie in the
second quadrant and both have length 5. Include zero to see what
happens where the direction is undefined.

| Index | Sign real | Sign imag. | Unit real | Unit imag. |
| --- | --- | --- | --- | --- |
| 0 | -1 | 1 | -0.6 | 0.8 |
| 1 | -1 | 1 | -0.8 | 0.6 |
| 2 | 0 | 0 | 0 | 0 |

The Sign columns give each component’s sign. The Unit columns give
the components of the unit phasor. The two sign pairs coincide. Dividing each nonzero input by 5
preserves the different directions, so the unit phasors are distinct.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [-3, -4, 0], imag: [4, 3, 0] }
const sign = mode => operate1D({ operation: 'sgn', input, params: { mode } })
const component = sign('component')
const unit = sign('unit')
console.table(Array.from(component.real, (value, n) => ({
  Index: n, 'Sign real': value, 'Sign imag.': component.imag[n],
  'Unit real': unit.real[n], 'Unit imag.': unit.imag[n]
})))
```

## Check the result

Both nonzero unit phasors satisfy $0.6^2+0.8^2=1$.
The component-wise results have squared length $1+1=2$. For unit
energy across a whole signal use [Normalize](normalize.md).

See the [implementation](../src/signals/operations/unary/SignumOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=sgn) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Sgn)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:sgn). Equations last checked by GPT-6.3 Astra Max on 2026-12-25. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D operators, Sgn)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:sgn). Equations last checked by GPT-6.3 Astra Max on 2026-12-25. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
