# 2D Delta

<!-- Generated from Chirplet article metadata -->

## Summary

A sampled point impulse: an in-bounds center receives $A_0$ and every other pixel is zero. An out-of-bounds center gives an all-zero grid. The ideal continuous counterpart is the 2D Dirac delta.

```math
f[x,y] = A_0\,\delta_{x,x_0}\,\delta_{y,y_0}
```

## Parameters

- **Amplitude** ($A_0$) — Signed value at the selected position
- **Center X** ($x_0$) — Integer horizontal coordinate of the impulse
- **Center Y** ($y_0$) — Integer vertical coordinate of the impulse

## Properties

- One nonzero sample when the center is in bounds and the amplitude is nonzero
- In bounds, sample sum: $A_0$; sample energy: $|A_0|^2$
- In bounds, discrete sifting: $\sum_{x,y}g[x,y]f[x,y]=A_0g[x_0,y_0]$
- An in-bounds impulse has flat DFT magnitude. Its position and the sign of its nonzero amplitude determine phase. FFT normalization sets the scale.

---

<!-- End generated reference -->

<!-- shared:example -->
## What happens as an impulse moves beyond the last column?

Generate a point of amplitude 3 on a centered grid with six columns
and four rows. Keep $y=1$ and move the center right. Count nonzero
samples and sum the entire image at each position.

| x | Count | Sum |
| --- | --- | --- |
| 1 | 1 | 3 |
| 2 | 1 | 3 |
| 3 | 0 | 0 |

The horizontal coordinates run from $-3$ to 2. At $x=2$ the point
reaches the last column. At $x=3$ it lies outside the grid, leaving
an empty image. A circular shift of an existing array would instead
wrap a point around to the first column.
<!-- /shared -->

## Run the example

The center coordinates of a sampled impulse are integers.

```js
import { generate2D } from '@nuthatch/math/generate2d'

console.table([1, 2, 3].map(x => {
  const { real } = generate2D({
    type: 'delta2d', rows: 4, cols: 6,
    params: { amplitude: 3, centerX: x, centerY: 1 }
  })
  const Count = real.filter(value => value !== 0).length
  const Sum = real.reduce((total, value) => total + value, 0)
  return { x, Count, Sum }
}))
```

<!-- shared:definition -->
## Sampled impulse

Each **Kronecker delta** in the formula checks one coordinate.
The factor $\delta_{x,x_0}$ equals 1 when $x=x_0$ and zero otherwise.
The second factor checks $y$. Only the sample at $(x_0,y_0)$ receives
the amplitude $A_0$. If that position lies outside the grid, the entire
signal is zero. Defining the same impulse in the imaginary part gives
it the value $\mathrm{i} A_0$ at that location.
<!-- /shared -->

<!-- shared:spectrum -->
The sample sum is $A_0$ when the impulse is in bounds. There is no infinite
height or infinitesimal pixel in the rendered image. In particular, changing
the grid size does not rescale the impulse amplitude to preserve an integral
in physical units.

With an unnormalized forward DFT, an in-bounds impulse has magnitude $|A_0|$
at every frequency. For $A_0\ne 0$, a shift adds a linear phase ramp and
reversing the amplitude's sign adds $\pi$ radians modulo $2\pi$.
Other FFT normalization choices scale the whole spectrum. Finite-grid
coordinates and centering determine the phase convention. The DFT
and its inverse operate on the discrete samples.

## Ideal continuous counterpart

The Dirac delta is a distribution defined by how it acts under integration.

```math
\iint g(x,y)\,A_0\delta(x-x_0)\delta(y-y_0)\,dx\,dy
=A_0g(x_0,y_0).
```

Its total weight is $A_0$. It has no finite pointwise height. The usual continuous
Fourier transform in cycles per unit is

```math
\mathcal F\{A_0\delta(x-x_0)\delta(y-y_0)\}
=A_0e^{-2\pi\mathrm{i}(\xi x_0+\eta y_0)}.
```

For nonzero $b,d$, $\delta(x/b)\delta(y/d)=|bd|\delta(x)\delta(y)$.
Separability of the impulse does not make an arbitrary 2D system separable.

## Unit-weight limits

These limits hold under integration against a continuous test function. Each
approximating function has integral 1 before taking the limit.

$$
\delta(x)\delta(y)=\lim_{a,b\to0^+}
\frac{1}{ab}\operatorname{RECT}(x/a)\operatorname{RECT}(y/b).
$$

For a 2D Gaussian of standard deviation $\sigma$,

$$
\delta(x)\delta(y)=\lim_{\sigma\to0^+}
\frac{1}{2\pi\sigma^2}e^{-(x^2+y^2)/(2\sigma^2)}.
$$

For a disk of **diameter** $a$, area $\pi a^2/4$,

$$
\delta(x)\delta(y)=\lim_{a\to0^+}
\frac{4}{\pi a^2}\mathbf 1_{\sqrt{x^2+y^2}<a/2}.
$$

Simply shrinking one of these shapes on a fixed pixel grid does not implement
the continuous limit. It can miss all samples or leave an incorrectly scaled
sample. Use the Delta generator for a discrete impulse.

## Polar coordinates

Away from the origin, an impulse at $(r_0,\theta_0)$ with $r_0>0$ has the form

$$
\frac{\delta(r-r_0)\delta_{2\pi}(\theta-\theta_0)}{r_0},
$$

where $\delta_{2\pi}$ is the periodic angular delta and the area element is
$`r\,dr\,d\theta`$. The denominator compensates for this area element.

At the origin the angle is undefined. One unambiguous construction is the
limit of unit-weight rings $\delta(r-\varepsilon)/(2\pi\varepsilon)$ as
$\varepsilon\to0^+$. Integrating a test function against each ring averages it
around the circle. The averages approach its value at the origin. This avoids
assigning an ambiguous endpoint weight to $\delta(r)/r$ on $r\ge0$.
<!-- /shared -->

See the [2D Delta implementation](../src/signals/generators2d/impulses.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=delta2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:delta2d). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
