# Step Wedge (Grayscale)

<!-- Generated from Chirplet article metadata -->

## Summary

A rotated rectangle divided into equal-width strips with linearly spaced signal values.

```math
f(x,y)=\begin{cases}
\dfrac{A_0}{N-1}\min\!\left(N-1,\left\lfloor N\left(\dfrac{x'}{w}+\dfrac12\right)\right\rfloor\right), & |x'|\leq w/2,\ |y'|\leq h/2\\ 0, & \text{otherwise}
\end{cases}
```

## Parameters

- **Amplitude** ($A_0$) — Value of the final strip; negative amplitudes are allowed
- **Center X** ($x_0$) — Horizontal center position
- **Center Y** ($y_0$) — Vertical center position
- **Width** ($w$) — Total width of the step wedge
- **Height** ($h$) — Height of the step wedge
- **Number of Steps** ($N$) — Whole number of levels, from 2 to 256 (default 11)
- **Rotation** ($φ$) — Rotation angle in radians

---

<!-- End generated reference -->

<!-- shared:example -->
## Does the right edge create an extra gray level?

Use four strips across a width of 8 and a height of 4, centered at the
origin with no rotation. Set the final amplitude to 3. Inspect the left
edge, each internal boundary and the last column of the wedge.

| x | y | Amplitude |
| --- | --- | --- |
| -4 | 0 | 0 |
| -2 | 0 | 1 |
| 0 | 0 | 2 |
| 2 | 0 | 3 |
| 4 | 0 | 3 |
| 5 | 0 | 0 |

The strip index increases every two pixels, beginning at $x=-4$.
At $x=4$ direct division would give index 4, but the last valid
index is 3. The right edge therefore stays at 3. The next sample
is outside the wedge and returns to zero. Four levels include three
equal amplitude increments.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'step-wedge', rows: 16, cols: 16,
  params: { numSteps: 4, width: 8, height: 4, amplitude: 3 }
})
const points = [[-4, 0], [-2, 0], [0, 0], [2, 0], [4, 0], [5, 0]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Amplitude: real[i] }
}))
```

<!-- shared:definition -->
## Formula

The step wedge divides a rectangle into $N$ strips of equal width, with linearly
spaced amplitudes from zero to $A_0$. Translate to the chosen center and rotate
into the rectangle's local coordinates.

$$
x'=(x-x_0)\cos\phi+(y-y_0)\sin\phi,\qquad
y'=-(x-x_0)\sin\phi+(y-y_0)\cos\phi.
$$

Inside $|x'|\leq w/2$ and $|y'|\leq h/2$, the strip index is
$k=\min(N-1,\lfloor N(x'/w+1/2)\rfloor)$ and the value is $A_0 k/(N-1)$.
Outside the rectangle the value is zero. The minimum keeps the right boundary
in the last strip. Here $N\geq2$,
$w,h\gt0$, and $\lfloor\cdot\rfloor$ is the floor function.

## Key Properties

The step wedge provides **discrete levels** from 0 to the selected amplitude. Negative amplitude reverses the numerical ordering. Use these properties when testing an image.

- **Sharp boundaries** between levels (tests edge rendering)
- **Constant regions** within each step (tests noise/banding)
- **Known reference values** at each step

### Step Spacing

This generator uses **linear amplitude increments**, giving levels
$0, A_0/(N-1), 2A_0/(N-1),\ldots,A_0$.

Other calibration targets may use perceptual or logarithmic spacing.
<!-- /shared -->

See the [Step Wedge (Grayscale) implementation](../src/signals/generators2d/test-patterns.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=step-wedge) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:step-wedge). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
