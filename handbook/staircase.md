# Staircase

<!-- Generated from Chirplet article metadata -->

## Summary

2D staircase quantization function. Piecewise-constant surface on rectangular grid with rotation.

$$
f(x,y) = A_0 \left( \lfloor \frac{x'}{W} \rfloor + \lfloor \frac{y'}{H} \rfloor \right)
$$

## Parameters

- **Amplitude** ($A_0$) — Scale factor for the quantized output
- **Center X** ($x_0$) — Origin offset along x-axis
- **Center Y** ($y_0$) — Origin offset along y-axis
- **Width** ($W$) — Cell width (quantization step along x-axis)
- **Height** ($H$) — Cell height (quantization step along y-axis)
- **Rotation** ($\phi$) — Grid rotation angle (radians)
- **Mode** ($mode$) — Quantization rule: Floor (round down) or Round (nearest)

## Properties

- Piecewise constant (staircase surface)
- Discontinuous at cell boundaries for nonzero amplitude
- For nonzero amplitude, integer multiples of the amplitude, including zero
- Sum of independent x and y quantization indices

---

<!-- End generated reference -->

<!-- shared:example -->
## What does rounding do at a negative half step?

Take unrotated cells four pixels wide and four pixels high. Follow
the row $y=0$ so the vertical coordinate contributes zero. Compare
rounding down with rounding to the nearest integer at the halfway
points of successive cells.

| x | Floor | Round |
| --- | --- | --- |
| -6 | -2 | -1 |
| -2 | -1 | 0 |
| 0 | 0 | 0 |
| 2 | 0 | 1 |
| 6 | 1 | 2 |

Dividing $-6$ by 4 puts the sample at $-1.5$ cell widths. The floor
is $-2$. For nearest-integer rounding, add $1/2$ before taking the
floor. This chooses $-1$, the larger neighboring integer. A tie at
$-0.5$ therefore goes to zero.
<!-- /shared -->

## Run the example

Mode 0 takes the floor. Mode 1 rounds to the nearest integer. The
origin is in row 4, column 8, counting from zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

function steps(mode) {
  return generate2D({
    type: 'staircase', rows: 8, cols: 16, params: { width: 4, height: 4, mode }
  }).real
}
const down = steps(0)
const nearest = steps(1)
console.table([-6, -2, 0, 2, 6].map(x => {
  const i = 4 * 16 + 8 + x
  return { x, Floor: down[i], Round: nearest[i] }
}))
```

<!-- shared:definition -->
## Definition

The **Staircase** function quantizes the two rotated coordinates and sums their integer indices. In **Floor** mode,

$$
f(x,y) = A_0 \left( \left\lfloor \frac{x'}{W} \right\rfloor + \left\lfloor \frac{y'}{H} \right\rfloor \right)
$$

where $(x', y')$ are centered and unrotated coordinates.

```math
\begin{pmatrix} x' \\ y' \end{pmatrix} = \begin{pmatrix} \cos\phi & \sin\phi \\ -\sin\phi & \cos\phi \end{pmatrix} \begin{pmatrix} x - x_0 \\ y - y_0 \end{pmatrix}
```

This creates a piecewise-constant surface with rectangular cells of size $(W, H)$, optionally rotated by $\phi$. The output value is the sum of the quantized x and y indices, scaled by $A_0$.

## Mode

- **Floor** rounds each coordinate downward with $Q(u) = \lfloor u \rfloor$
- **Round** chooses the nearest integer with $Q(u) = \lfloor u + 0.5 \rfloor$

```math
f_{\text{round}}(x,y) = A_0 \left( \mathrm{round}\!\left(\frac{x'}{W}\right) + \mathrm{round}\!\left(\frac{y'}{H}\right) \right)
```

Round uses ties toward positive infinity, including for negative coordinates.
$Q(-1.5)=-1$, $Q(-0.5)=0$, and $Q(0.5)=1$.

Width and height must be positive.
<!-- /shared -->

<!-- shared:error -->
## Quantization Error

Divide the local X coordinate $x'$ by the cell width $W$ to express
the position in cell widths. The difference between that number and
the integer index assigned by $Q$ gives the error in cell widths.

```math
e_x = \frac{x'}{W} - Q\!\left(\frac{x'}{W}\right)
```

With **Floor**, $0\le e_x\lt1$. With **Round**, $-0.5\le e_x\lt0.5$.
Multiply $e_x$ by $W$ to express the error in the original coordinate
units. For example, if $W=4$ pixels and $x'=5$ pixels, then $x'/W=1.25$.
Both rules give index 1. The error is a quarter of a cell, or one pixel.

## Examples

| Operation | Result for $(2.3, 1.7)$ |
| --------- | ----------------------- |
| Floor     | $(2, 1)$                |
| Round     | $(2, 2)$                |

Floor differs from truncation toward zero. For example, $\lfloor-1.7\rfloor=-2$.
Finite samples near cell boundaries are subject to floating-point coordinate
precision. Very fine grids may be undersampled. This coordinate quantizer does
not antialias a continuous signal or simulate an entire analog-to-digital converter.
<!-- /shared -->

See the [Staircase implementation](../src/signals/generators2d/staircase.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=staircase) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:staircase). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
