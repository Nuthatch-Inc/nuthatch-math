# 2D Exponential Decay

<!-- Generated from Chirplet article metadata -->

## Summary

Circularly symmetric exponential; common in scattering and decay processes.

$$
f(r) = A_0 \exp\left[-\frac{r}{\tau}\right]
$$

## Parameters

- **Amplitude** ($A_0$) — Signed value at the center
- **Center X** ($x_0$) — Horizontal center position
- **Center Y** ($y_0$) — Vertical center position
- **Decay Length** ($\tau$) — Characteristic decay distance (1/e point)

## Properties

- Circularly symmetric
- Cusp at the selected center for nonzero amplitude
- Slower decay than Gaussian
- Generalized Lorentzian Fourier profile with power 3/2 in the denominator

---

<!-- End generated reference -->

<!-- shared:example -->
## What does the diagonal reveal about radial decay?

Center an exponential profile at the origin with decay length 5
and unit peak. Walk three samples right and four up, then compare
the value there with the value five samples along either axis.

| x | y | Value |
| --- | --- | --- |
| 3 | 0 | 0.548812 |
| 0 | 4 | 0.449329 |
| 3 | 4 | 0.367879 |
| 5 | 0 | 0.367879 |
| 0 | 5 | 0.367879 |

The distance to $(3,4)$ is $\sqrt{3^2+4^2}=5$, so the field
equals $e^{-1}$. Multiplying the two separate axial readings at
$(3,0)$ and $(0,4)$ would give $e^{-7/5}$, about 0.247. For a
nonzero peak the radial exponential cannot be factored into independent
horizontal and vertical profiles.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'exponential-decay', rows: 16, cols: 16,
  params: { decayLength: 5 }
})
const points = [[3, 0], [0, 4], [3, 4], [5, 0], [0, 5]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Value: real[i] }
}))
```

<!-- shared:definition -->
## Definition

The **2D exponential decay** function depends on radial distance.

$$
f(r) = A_0 \exp\left[-\frac{r}{\tau}\right],\qquad r=\sqrt{(x-x_0)^2+(y-y_0)^2}
$$

Here $\tau\gt0$ is the decay length (distance at which the value drops to $1/e$
of the center value). The following symmetry/transform formulas use center zero.
<!-- /shared -->

<!-- shared:properties -->
## Non-Separable

For $x y\ne 0$, the radial factor differs from the product of the two axial factors.

$$
e^{-\sqrt{x^2 + y^2}/\tau} \neq e^{-|x|/\tau} \cdot e^{-|y|/\tau}
$$

## Cusp Behavior

For nonzero amplitude, the function has a **cusp** at its center. The outward radial derivative is

$$
\left.\frac{\partial f}{\partial r}\right|_{r=0^+} = -\frac{A_0}{\tau}
$$

Compare to the Gaussian which is smooth at the origin.

## Volume

```math
\iint f(r) \, dx\,dy = 2\pi A_0 \int_0^\infty r \cdot e^{-r/\tau} \, dr = 2\pi A_0 \tau^2
```

## Fourier Transform

```math
\mathcal{F}\{e^{-r/\tau}\} = \frac{2\pi\tau^2}{(1 + 4\pi^2\tau^2\rho^2)^{3/2}}
```

This is a **generalized Lorentzian** in the frequency domain, with an envelope
that decays as $\rho^{-3}$. It differs from the ordinary Lorentzian transform
of a two-sided **1D** exponential. Here $\rho=\sqrt{\xi^2+\eta^2}$ is frequency
in cycles per coordinate unit. Multiply by $A_0$ and by
$e^{-2\pi\mathrm{i}(x_0\xi+y_0\eta)}$ for the scaled, shifted generator.
This is a continuous-transform formula. A finite FFT includes sampling,
truncation and the chosen normalization. Its bins need not equal this continuous
profile exactly.

## Comparison with Gaussian

| Property   | Exponential   | Gaussian                |
| ---------- | ------------- | ----------------------- |
| At origin  | Cusp          | Smooth                  |
| Decay      | $e^{-r/\tau}$ | $e^{-r^2/(2\sigma^2)}$ |
| Separable  | No            | Yes                     |
| FT shape   | Generalized Lorentzian | Gaussian       |
| Strictly band-limited | No | No                     |
<!-- /shared -->

See the [2D Exponential Decay implementation](../src/signals/generators2d/radialExponential.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=exponential-decay) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:exponential-decay). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
