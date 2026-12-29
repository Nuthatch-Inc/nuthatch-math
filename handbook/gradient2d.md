# Gradient 2D

<!-- Generated from Chirplet article metadata -->

## Summary

A finite-width linear ramp between two endpoint values, constant outside its transition.

$$
f(x,y)=A_{min}+\operatorname{clamp}(u/w+1/2,0,1)(A_{max}-A_{min})
$$

## Parameters

- **Min Amplitude** ($A_{min}$) — Value at the negative end of the transition (u = −w/2)
- **Max Amplitude** ($A_{max}$) — Value at the positive end of the transition (u = w/2)
- **Center X** ($x_0$) — Horizontal center of the gradient
- **Center Y** ($y_0$) — Vertical center of the gradient
- **Width** ($w$) — Total width of the gradient transition (pixels)
- **Rotation** ($\theta$) — Direction of the gradient (radians); 0 = horizontal, π/2 = vertical

## Properties

- Linear amplitude change along a rotatable direction
- Constant amplitude in the perpendicular direction
- Values stay between the two endpoint levels, even when their numerical order is reversed
- A sampled test pattern, not the gradient differential operator

---

<!-- End generated reference -->

<!-- shared:example -->
## Can a ramp decrease from left to right?

Use a horizontal ramp four samples wide. Set the left endpoint to 3
and the right endpoint to $-1$. The midpoint lies at the origin.

| x | y | Value |
| --- | --- | --- |
| -3 | 0 | 3 |
| -2 | 0 | 3 |
| 0 | 0 | 1 |
| 0 | 2 | 1 |
| 2 | 0 | -1 |
| 3 | 0 | -1 |

Across the transition the slope is $(-1-3)/4=-1$ per sample. At
the midpoint the value is $(3-1)/2=1$. Beyond either end the nearest
endpoint value continues unchanged. Moving in the perpendicular
direction leaves each reading unchanged.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'gradient2d', rows: 16, cols: 16,
  params: { minAmplitude: 3, maxAmplitude: -1, width: 4 }
})
const points = [[-3, 0], [-2, 0], [0, 0], [0, 2], [2, 0], [3, 0]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Value: real[i] }
}))
```

<!-- shared:definition -->
## Formula

The gradient linearly interpolates between $A_{min}$ and $A_{max}$ along a rotatable direction.

```math
f(x, y) = A_{min} + \text{clamp}\!\left(\frac{u}{w} + \frac{1}{2},\; 0,\; 1\right) \cdot (A_{max} - A_{min})
```

where $u$ is the projected coordinate along the gradient direction.

$$
u = (x - x_0)\cos\theta + (y - y_0)\sin\theta
$$

At $u = -w/2$ the amplitude equals $A_{min}$. At $u = +w/2$ it equals $A_{max}$. Values are clamped outside this range.

## Key Properties

The gradient varies linearly along direction $\theta$ and remains constant in
the perpendicular direction. Its interpolation fraction is clamped to $[0,1]$,
so it stays between the two endpoint values. The subscripts label the two endpoints.
Choosing $A_{min}>A_{max}$ gives a descending ramp.

At its center the value is the average of the endpoints. Inside the transition,
the slope along $u$ is $(A_{max}-A_{min})/w$. Outside, the signal is constant.
Equal endpoints give a constant signal. Here “gradient” describes the ramp itself.
Differentiating an existing image is a separate operation.
<!-- /shared -->

See the [Gradient 2D implementation](../src/signals/generators2d/apertures.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=gradient2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:gradient2d). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
