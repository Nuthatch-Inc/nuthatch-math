# X/Y Separable (Cartesian)

<!-- Generated from Chirplet article metadata -->

## Summary

A Cartesian separable function is the product of two one-dimensional functions. One depends on the horizontal coordinate and the other on the vertical coordinate.

$$
f[x,y] = g[x] \cdot h[y]
$$

## Parameters

- **X Term** ($`g(x)`$) — 1D function applied along the horizontal axis
- **Y Term** ($`h(y)`$) — 1D function applied along the vertical axis

## Properties

- Product of two 1D functions from the separable function picker
- Fourier transform is separable: F(ξ,η) = G(ξ)·H(η)
- Efficient GPU computation via outer product

---

<!-- End generated reference -->

<!-- shared:example -->
## Why does multiplying two imaginary ramps give a real field?

Use the imaginary line $\mathrm{i}x$ for the horizontal factor and
$\mathrm{i}y$ for the vertical factor. Choose unit slopes and both
centers at zero. Compare samples in all four quadrants.

| x | y | Real | Imaginary |
| --- | --- | --- | --- |
| 2 | 3 | -6 | 0 |
| -2 | 3 | 6 | 0 |
| -2 | -3 | -6 | 0 |
| 2 | -3 | 6 | 0 |
| 0 | 3 | 0 | 0 |

Since $\mathrm{i}^2=-1$, the product is $-xy$. The field is
negative where the coordinates have like signs, positive where their
signs differ and zero on either axis. Reversing both coordinates
preserves the product. The result has no imaginary component.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real, imag } = generate2D({
  type: 'xy-separable', rows: 16, cols: 16,
  params: {
    xTerm: { type: 'line', mode: 'imaginary', params: { width: 1 } },
    yTerm: { type: 'line', mode: 'imaginary', params: { width: 1 } }
  }
})
const points = [[2, 3], [-2, 3], [-2, -3], [2, -3], [0, 3]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Real: real[i], Imaginary: imag[i] }
}))
```

<!-- shared:definition -->
## Definition

A Cartesian-separable function is a product of two one-dimensional functions.

$$
f(x,y)=g(x)h(y).
$$
<!-- /shared -->

<!-- shared:coordinates -->
## Coordinates and channels

Coordinates are measured in sample spacings. For a $W\times H$ grid with a
centered origin, column $c$ has $x=c-\lfloor W/2\rfloor$. Screen row $r$ has
$y=\lfloor H/2\rfloor-r$ in Math mode and $y=r-\lfloor H/2\rfloor$ in Image mode.
For a corner origin, $x=c$. Then $y=H-1-r$ in Math mode and $y=r$ in Image mode.

For two complex factors use ordinary complex multiplication.

$$
(g_R+\mathrm{i} g_I)(h_R+\mathrm{i} h_I)
=(g_Rh_R-g_Ih_I)+\mathrm{i}(g_Rh_I+g_Ih_R).
$$

Two purely imaginary factors therefore give the real product $-g_Ih_I$.
<!-- /shared -->

<!-- shared:transform -->
## Fourier transform

With the continuous kernel $\exp[-\mathrm{i}2\pi(\xi x+\eta y)]$,

```math
\mathcal F\{g(x)h(y)\}(\xi,\eta)=G(\xi)H(\eta).
```

For example, a unit-height rectangle of positive widths $a,b$ transforms to
$`ab\,\operatorname{sinc}(a\xi)\operatorname{sinc}(b\eta)`$ using normalized sinc.
The discrete transform of a sampled outer product also factors into the two
1D DFTs with consistent normalization. Sampling and truncation mean that an FFT
of a finite image need not equal the continuous formula at every bin.
<!-- /shared -->

<!-- shared:symmetry -->
## Symmetry and rotation

For real factors centered at zero, the two reflections below change the sign
of one coordinate at a time. A half-turn changes both signs.

| X factor | Y factor | $x\mapsto -x$ | $y\mapsto -y$ | Half-turn |
| --- | --- | --- | --- | --- |
| Even | Even | Unchanged | Unchanged | Unchanged |
| Even | Odd | Unchanged | Changes sign | Changes sign |
| Odd | Even | Changes sign | Unchanged | Changes sign |
| Odd | Odd | Changes sign | Changes sign | Unchanged |

These properties do not imply quarter-turn symmetry. Different horizontal and
vertical widths, for example, distinguish a rectangle from a square.

A rotated pattern is described by

$$
f_\alpha(x,y)=g(x\cos\alpha+y\sin\alpha)
             h(-x\sin\alpha+y\cos\alpha).
$$

It is generally no longer separable in the original axes. Circular apertures
and arbitrary images also need other constructions. Use a suitable native 2D
function or a rotation operation. An isotropic Gaussian is a special case that
remains separable after rotation.
<!-- /shared -->

See the [X/Y Separable (Cartesian) implementation](../src/signals/generators2d/separable.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=xy-separable) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:xy-separable). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-28.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
