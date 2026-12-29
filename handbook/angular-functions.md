# Angular Function

<!-- Generated from Chirplet article metadata -->

## Summary

A cosine of azimuthal angle inside a circular aperture.

```math
f(x,y)=A_0\cos(n\theta+\phi)\,\mathbf{1}_{r\le R}
```

## Parameters

- **Amplitude** ($A_0$) — Signed scale; the value lies between −|A₀| and |A₀|.
- **Center** ($x_0,y_0$) — Origin for the radius and azimuthal angle.
- **Radius** ($R$) — Positive radius of the enclosing circle; its edge is included.
- **Angular Mode** ($n$) — Integer from 1 to 36; number of cosine periods around the circle.
- **Phase** ($\phi$) — Cosine phase in radians; the pattern rotation is −φ/n.

## Properties

- Constant along each ray for $0\lt r\le R$
- $n$ positive and $n$ negative lobes for positive amplitude
- Separable as a radial aperture times an angular cosine

---

<!-- End generated reference -->

<!-- shared:example -->
## How far does a quarter-cycle phase offset turn a two-cycle pattern?

Take angular mode 2 with unit amplitude inside a disk of radius 5.
At zero phase the positive lobes point right and left. Add a phase
offset of $\pi/2$ radians and follow the rays through the points below.

| x | y | Amplitude |
| --- | --- | --- |
| 2 | 0 | 0.000000 |
| 2 | -2 | 1.000000 |
| 3 | -3 | 1.000000 |
| 2 | 2 | -1.000000 |
| 4 | -4 | 0.000000 |

For a positive maximum, $2\theta+\pi/2$ must equal a multiple
of $2\pi$. The ray at $-\pi/4$ meets this condition. The maximum
has turned clockwise by 45° in mathematical coordinates. At $(4,-4)$
the angle is still correct, but the radius exceeds 5.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'angular-functions', rows: 16, cols: 16,
  params: { angularMode: 2, radius: 5, phase: Math.PI / 2 }
})
const points = [[2, 0], [2, -2], [3, -3], [2, 2], [4, -4]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Amplitude: real[i] }
}))
```

<!-- shared:definition -->
## Definition

The Angular Function generator evaluates

```math
f(x,y)=\begin{cases}
A_0\cos(n\theta+\phi),&r\le R,\\ 0,&r\gt R,
\end{cases}
```

where $r=\sqrt{(x-x_0)^2+(y-y_0)^2}$ and
$\theta=\mathrm{atan2}(y-y_0,x-x_0)$ away from the center. Angle zero
points along positive $x$. Positive angle turns toward positive $y$. Image
coordinates can therefore reverse its apparent screen direction.

At the center, angle is undefined. The generator samples $\theta=0$
there, giving $f(x_0,y_0)=A_0\cos\phi$. This convention chooses one value because
the limit generally depends on the direction of approach. The enclosing circle includes its
edge with the full angular value. This aperture convention differs from the
half-valued boundary of the Cylinder generator.

## Reading the pattern

For nonzero amplitude, mode $n$ gives $n$ complete cosine cycles and **$2n$ alternating lobes**.

- Mode $n=1$ has one positive and one negative lobe.
- Mode $n=2$ has two positive and two negative lobes.
- Mode $n=3$ has three positive and three negative lobes.

The amplitude may be negative, reversing the lobes' signs, or zero. Phase
shifts the cosine. A phase change $\Delta\phi$ rotates the pattern by
$-\Delta\phi/n$ radians. The angular displacement depends on the mode number.
Along each ray the value is independent of radius for
$0\lt r\le R$. Outside the aperture the value is zero.
<!-- /shared -->

See the [Angular Function implementation](../src/signals/generators2d/angularFunction.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=angular-functions) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:angular-functions). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
