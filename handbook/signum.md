# Signum

<!-- Generated from Chirplet article metadata -->

## Summary

Assigns opposite signed amplitudes on either side of a center, with exactly zero at the center. Negative width reverses direction.

```math
A_0\,\mathrm{SGN}\!\left[\frac{x-x_0}{b_0}\right],\qquad b_0\ne0
```

## Parameters

- **Amplitude** ($A_0$) — Signed scale; possible values are −A₀, 0 and +A₀
- **Center** ($x_0$) — Position of the sign transition and its exact zero
- **Width** ($b_0$) — Direction only: positive preserves the sign, negative reverses it; zero uses the positive direction

## Properties

- Exactly zero at the center
- Odd about its center: $f(x_0+t)=-f(x_0-t)$
- Signed widths of the same sign give identical values
- Range: $[-|A_0|,|A_0|]$; only $-A_0$, $0$ and $A_0$ occur
- Infinite support for nonzero amplitude

---

<!-- End generated reference -->

<!-- shared:example -->
## Does a wider signum function take longer to change sign?

Take amplitude 2 and center 3. Compare widths 1 and $-4$. Each
function changes sign where the coordinate passes through the center.
Only the sign of the width determines the direction of that change.

| Position | Width 1 | Width -4 |
| --- | --- | --- |
| 1 | -2 | 2 |
| 2 | -2 | 2 |
| 3 | 0 | 0 |
| 4 | 2 | -2 |
| 5 | 2 | -2 |

At position 2 the scaled coordinates are $-1$ and $1/4$.
The first is negative and the second positive, so the outputs are
$-2$ and 2. At the center both arguments vanish. The change of sign
still occurs at a single point.
<!-- /shared -->

## Calculate the samples

The eight samples start at position 0. Both arrays contain the transition at index 3.

```js
import { generate1D } from '@nuthatch/math/generate1d'

function profile(width) {
  return generate1D({
    type: 'signum', dimension: 8, zeroCentered: false,
    params: { amplitude: 2, center: 3, width }
  }).real
}

const forward = profile(1)
const reversed = profile(-4)
console.table([1, 2, 3, 4, 5].map(x => ({
  Position: x, 'Width 1': forward[x], 'Width -4': reversed[x]
})))
```

<!-- shared:definition -->
## Definition and midpoint

Easton's Chapter 6, equations 6.7–6.8, defines

```math
\mathrm{SGN}[u]=
\begin{cases}
-1 & u<0,\\ 0 & u=0,\\ 1 & u>0.
\end{cases}
```

For nonzero width, the generator evaluates $u=(x-x_0)/b_0$ and multiplies by
$A_0$. At exactly $x=x_0$, the value is zero: the average of the left and
right limits. A nearby nonzero argument takes a side value, not an averaged
transition. This distinction matters when sampling the function.
<!-- /shared -->

<!-- shared:relationships -->
## Relationships and derivative

For the unit profiles, including their midpoint values,

```math
\mathrm{SGN}[u]=2\mathrm{STEP}[u]-1,\qquad
|u|=u\,\mathrm{SGN}[u].
```

Let $d=1$ for nonnegative width and $d=-1$ for negative width. The scaled,
translated function is $`f(x)=A_0d\,\mathrm{SGN}[x-x_0]`$, with distributional
derivative

```math
f'(x)=2A_0d\,\delta(x-x_0).
```

This describes the jump's strength. A derivative calculated from a sampled
array is a discrete approximation; it is not a literal continuous Dirac delta.
<!-- /shared -->

<!-- shared:fourier -->
## Fourier transform and sampling

Use the continuous transform convention
$`\widehat f(\xi)=\int f(x)e^{-2\pi\mathrm{i}\xi x}\,dx`$, with $\xi$ in cycles
per coordinate unit. Signum does not decay at infinity, so its Fourier
transform is understood **as a distribution**, using the Cauchy principal value:

```math
\widehat f(\xi)=A_0d\,e^{-2\pi\mathrm{i} x_0\xi}
\operatorname{PV}\!\left(\frac{1}{\mathrm{i}\pi\xi}\right).
```

For nonzero frequency, this has the usual reciprocal-frequency expression.
At zero frequency it is not an ordinary function value obtained by division;
PV specifies how the singular expression acts under integration. One way to
understand this is to multiply signum by $e^{-\epsilon|x-x_0|}$, transform the
resulting integrable function, and let $\epsilon$ tend to zero from above.

A centered real signum has a purely imaginary, odd continuous spectrum. A
translation adds the phase factor above, so that conclusion does not generally
hold for a shifted function. There is no additional delta term in this
principal-value transform.

A finite sampled FFT transforms the actual array. Its truncation, coordinate
origin, spacing and FFT normalization matter. Even its DC bin need not be zero:
unit signum sampled at $-8,-7,\ldots,7$ has sample sum $-1$, because there is one
more negative sample than positive sample. Odd symmetry of the continuous
function does not make that finite array symmetrically sampled.

## Uses

Signum models polarity selection, threshold decisions and idealized jumps. As
a spatial function, it can describe two regions of opposite sign. Applying a
sign operation to an existing signal is a separate operation; this generator
constructs the function of the coordinate shown above.
<!-- /shared -->

## How to check the calculation

The [signum generator](../src/signals/generators/piecewise.js) compares each position with the center
and uses the sign of the [width](../src/signals/generators/stepSignumParameters.js). Try width
0. The generator uses the positive direction in that case. Moving the
center to 3.5 removes the sample of height 0 at the jump because the
transition now lies between adjacent samples.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=signum) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:signum). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
