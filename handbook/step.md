# Step

<!-- Generated from Chirplet article metadata -->

## Summary

A signed plateau on one side of a transition, zero on the other, and exactly half the plateau value at the transition.

```math
A_0\,\mathrm{STEP}\!\left[\frac{x-x_0}{b_0}\right],\qquad b_0\ne0
```

## Parameters

- **Amplitude** ($A_0$) — Signed plateau value; the transition sample is A₀/2
- **Center** ($x_0$) — Position of the transition and its exact half-height sample
- **Width** ($b_0$) — Direction only: positive activates the right side, negative the left; zero uses the positive direction

## Properties

- Exactly $A_0/2$ at the center
- Possible values: $0$, $A_0/2$ and $A_0$
- Width magnitude has no effect; its sign selects the active side
- Complement identity: $f(x_0+t)+f(x_0-t)=A_0$
- Semi-infinite support for nonzero amplitude

---

<!-- End generated reference -->

<!-- shared:example -->
## What happens when you reverse the step?

Compare two steps of amplitude 2 centered at 3. Use width 1 for
the first and $-4$ for the second. Each row shows the heights at one
position on the common grid.

| Position | Width 1 | Width -4 |
| --- | --- | --- |
| 1 | 0 | 2 |
| 2 | 0 | 2 |
| 3 | 1 | 1 |
| 4 | 2 | 0 |
| 5 | 2 | 0 |

The two plateau heights add to 2 at every position. At the
transition each step takes the average of its left and right limits,
so $1+1=2$ there too. The factor of 4 in the second width has no
effect on the sharpness of the transition.
<!-- /shared -->

## Calculate the samples

The eight samples start at position 0. Both arrays contain the transition at index 3.

```js
import { generate1D } from '@nuthatch/math/generate1d'

function profile(width) {
  return generate1D({
    type: 'step', dimension: 8, zeroCentered: false,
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

Easton's Chapter 6, equations 6.10–6.11, defines

```math
\mathrm{STEP}[u]=
\begin{cases}
0 & u\lt0,\\ \tfrac12 & u=0,\\ 1 & u\gt0.
\end{cases}
```

For nonzero width, the generator evaluates $u=(x-x_0)/b_0$ and multiplies by $A_0$.
At exactly $x=x_0$, the result is $A_0/2$, the average of the two side values.
A nearby sample gets its side's value; the step is not a smooth ramp. If the
center falls between samples, the array need not contain a half-height sample.
<!-- /shared -->

<!-- shared:relationships -->
For nonzero amplitude, support extends from the center to infinity on the
active side. There is no finite continuous area or energy: the signed area
diverges positively for $A_0\gt0$ and negatively for $A_0\lt0$. At zero amplitude,
the signal, its area and its energy are all zero.

## Relationships and derivative

For the unit profiles, including their midpoint values,

$$
\mathrm{STEP}[u]=\frac{1+\mathrm{SGN}[u]}{2},\qquad
\mathrm{STEP}[u]+\mathrm{STEP}[-u]=1.
$$

Let $d=1$ for nonnegative width and $d=-1$ for negative width. Then
$f(x)=A_0\mathrm{STEP}[d(x-x_0)]$ has distributional derivative

```math
f'(x)=A_0d\,\delta(x-x_0).
```

Its jump has strength $A_0d$. A derivative computed from a sampled array is a
discrete approximation, not a literal continuous Dirac delta.

Two translated positive-direction steps form a rectangle. For a full width
$B\ne0$,

```math
\mathrm{RECT}\!\left[\frac{x-x_0}{B}\right]
=\mathrm{STEP}\!\left[x-x_0+\frac{|B|}{2}\right]
-\mathrm{STEP}\!\left[x-x_0-\frac{|B|}{2}\right].
```
<!-- /shared -->

<!-- shared:fourier -->
## Fourier transform and finite sampling

Use the continuous convention
$`\widehat f(\xi)=\int f(x)e^{-2\pi\mathrm{i}\xi x}\,dx`$, with $\xi$ in cycles
per coordinate unit. Step does not decay on its active side, so its transform
is a **distribution**, not an ordinary convergent integral:

```math
\widehat f(\xi)=\frac{A_0}{2}\delta(\xi)
+A_0d\,e^{-2\pi\mathrm{i} x_0\xi}
\mathrm{PV}\!\left(\frac{1}{2\pi\mathrm{i}\xi}\right).
```

The constant half of STEP=(1+SGN)/2 supplies the delta term. Its coefficient
is $A_0/2$ for either direction. Reflection changes the sign of the
principal-value term, and translation adds its phase factor. PV denotes the
Cauchy principal value; dividing by zero does not define a spectral sample.

One way to verify the transform is to multiply the step by
$e^{-\epsilon|x-x_0|}$. For $\epsilon\gt0$, the resulting ordinary transform is

$$
\frac{A_0 e^{-2\pi\mathrm{i} x_0\xi}}{\epsilon+2\pi\mathrm{i} d\xi}.
$$

As $\epsilon$ tends to zero from above, the limit is understood as a
distribution: the delta term must be retained. Taking only the pointwise limit
at nonzero frequency would miss it.

A finite FFT transforms the sampled array and depends on its extent, spacing,
origin and normalization. It does not display the continuous delta and principal value formula exactly. For example, unit positive-direction Step sampled at
$-8,-7,\ldots,7$ has unscaled sum $7.5$, not $8$. The half-height transition
and the number of samples on each side both affect the finite array's DC bin.

## Uses

Step models ideal switching, aperture edges and piecewise signals. Multiplying
a signal by STEP[t] removes its negative-time values and halves its value at
t=0 under this midpoint convention. A causal signal is zero for negative time;
causality alone does not require that its sample at zero be halved.
<!-- /shared -->

## How to check the calculation

The [step generator](../src/signals/generators/piecewise.js) compares each position with the center
and uses the sign of the [width](../src/signals/generators/stepSignumParameters.js). Try width
0. The generator uses the positive direction in that case. Moving the
center to 3.5 removes the sample of height 1 at the jump because the
transition now lies between adjacent samples.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=step) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-26, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:step). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
