# Limiting the components of a complex sample

<!-- Generated from Chirplet article metadata -->

## Summary

Clip limits the real and imaginary components of each sample to a specified range. Hard clipping replaces values outside the range with the nearest limit. Soft clipping approaches the limits gradually.

```math
\text{clip}(f[x], a, b) =
\begin{cases}
a & \text{if } f[x] < a \\ f[x] & \text{if } a \leq f[x] \leq b \\ b & \text{if } f[x] > b
\end{cases}
```

## Parameters

- **Minimum (a)** ($a$) — Minimum output value (lower clipping bound); unset uses −1e38
- **Maximum (b)** ($b$) — Maximum output value (upper clipping bound); unset uses +1e38
- **Soft** ($soft$) — Use soft clipping (tanh) instead of hard cutoff

## Properties

- **Bounded components**: Each output component lies between the lower and upper bounds.
- **Nonlinear**: Can create harmonic distortion.
- **Hard clipping is idempotent**. Repeating it with the same bounds leaves the result unchanged. With distinct bounds, repeating Soft can change the result.
- **May change DC**: Clipping can change the mean even when the original mean lies within the bounds.

---

<!-- End generated reference -->

Clipping constrains a signal’s range. Hard clipping leaves values
inside the interval unchanged. Soft clipping rounds the transition into
the limiting region.

<!-- shared:definition -->
## Mathematical Definition

The following transfer formulas take a real scalar $f$. For a complex sample
$z=u+\mathrm{i} v$, the displayed notation means
$\operatorname{clip}(z;a,b)=\operatorname{clip}(u;a,b)+\mathrm{i}\operatorname{clip}(v;a,b)$.
The same componentwise convention applies to softclip. It does not clip the
complex magnitude or compare complex numbers with an inequality.

$$
\text{clip}(f[x], a, b) = \max(a, \min(f[x], b))
$$

Reading the cases separately shows which values change.

```math
\text{clip}(f, a, b) =
\begin{cases}
a & f < a \\ f & a \leq f \leq b \\ b & f > b
\end{cases}
```
<!-- /shared -->

<!-- shared:example -->
## Can the length of a clipped sample exceed the upper bound?

Clip each component to $[-1,1]$. Use the three inputs
$3+4\mathrm{i}$, $-2$ and $0.5-0.5\mathrm{i}$. The Real and Imaginary
columns give the clipped components.

| Sample | Real | Imaginary | Length |
| --- | --- | --- | --- |
| 0 | 1 | 1 | 1.414214 |
| 1 | -1 | 0 | 1 |
| 2 | 0.5 | -0.5 | 0.707107 |

The first sample lands at a corner of the square of permitted
values. Its distance from zero is $\sqrt{1^2+1^2}=\sqrt{2}$. The
third sample lies inside the square and stays in place.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [3, -2, 0.5], imag: [4, 0, -0.5] }
const { real, imag } = operate1D({
  operation: 'clip', input, params: { a: -1, b: 1, soft: false }
})
console.table(Array.from(real, (value, n) => ({
  Sample: n, Real: value, Imaginary: imag[n], Length: Math.hypot(value, imag[n])
})))
```

<!-- shared:soft -->
## Soft Clipping

Soft clipping uses a hyperbolic tangent to compress each component toward its bounds.

$$
\text{softclip}(f, a, b) = c + r \cdot \tanh\left(\frac{f - c}{r}\right)
$$

For $a=b$, both components equal $a$ and the operation skips the division.
For $a<b$, $c = (a + b)/2$ is the midpoint and $r = (b - a)/2$ is the
half-range. The curve has slope one at the midpoint. It smooths the
corners of hard clipping and changes values inside the interval too.
For example, applying symmetric soft clipping twice attenuates a nonzero sample
further, whereas hard clipping twice gives the same result as once.
<!-- /shared -->

## Check the result

Apply the hard limit again and no component changes. With an
asymmetric interval the two coordinates still undergo the same test.
For instance, clipping to [1, 2] turns a zero imaginary component into
1, even for a real input.

See the [implementation](../src/signals/operations/unary/ClipOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=clip) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Clip)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:clip). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

[Documentation of code correctness (2D operators, Clip)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:clip). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
