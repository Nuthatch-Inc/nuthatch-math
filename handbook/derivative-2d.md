# The gradient of a sampled image

<!-- Generated from Chirplet article metadata -->

## Summary

The 2D derivative measures how quickly pixel values change along each axis. The gradient magnitude highlights edges regardless of their orientation.

$$
|\nabla f| = \sqrt{\left|\frac{\partial f}{\partial x}\right|^2 + \left|\frac{\partial f}{\partial y}\right|^2}
$$

## Parameters

- **Mode** ($\text{mode}$) — Choose the gradient magnitude, the change per pixel to the right, or the change per pixel upward.

## Properties

- **Sample spacing.** Each directional difference measures change per pixel.
- **Central differences.** Subtract the sample one step behind from the sample one step ahead, then divide by two.
- **Circular boundaries.** At an edge, the opposite edge supplies the missing neighbor.
- **Complex images.** Each directional difference can be complex. Magnitude combines the changes in both channels and both directions into one real number.

---

<!-- End generated reference -->

The gradient of a real image points in the direction of steepest
increase. Its components measure the local change per pixel toward the
right and upward.

<!-- shared:definition -->
## Mathematical Definition

### Central Differences (Discrete)

**Horizontal derivative**

**X (right)** compares the pixel on the right with the pixel on the
left. Those pixels are two steps apart, so divide the difference by two.

$$D_x f[x,y] = \frac{f[x+1, y] - f[x-1, y]}{2}$$

**Vertical derivative**

**Y (up)** subtracts the sample below the current pixel from the sample
above it, then divides by two. With **Math** axes,
the displayed coordinate $y$ increases upward.

$$D_y f[x,y] = \frac{f[x, y+1] - f[x, y-1]}{2}$$

With **Image** axes, $y$ increases downward. The sample above the current
pixel now has coordinate $y-1$, so the same upward difference reads

$$D_y f[x,y] = \frac{f[x, y-1] - f[x, y+1]}{2}.$$

**Gradient magnitude**

$$|\nabla f|[x,y] = \sqrt{|D_x f[x,y]|^2 + |D_y f[x,y]|^2}.$$

For complex $f=a+\mathrm{i} b$, magnitude means

$$|\nabla f|=\sqrt{(D_xa)^2+(D_ya)^2+(D_xb)^2+(D_yb)^2}.$$

It is always real and nonnegative, including for a purely imaginary input.
Multiplying the input by a constant complex phase leaves this norm unchanged.
The X and Y modes retain the signed complex derivatives.
<!-- /shared -->

<!-- shared:example -->
## What happens to the gradient at the edge of a ramp?

Use a three-row image. From top to bottom the rows are $(8,11,14)$,
$(4,7,10)$ and $(0,3,6)$. Read the middle column, numbering the rows
from zero at the top. Each difference uses circular neighbors.

| Row | Right | Up | Magnitude |
| --- | --- | --- | --- |
| 0 | 3 | -2 | 3.605551 |
| 1 | 3 | 4 | 5 |
| 2 | 3 | -2 | 3.605551 |

At the center, $(10-4)/2=3$ and $(11-3)/2=4$, giving length 5.
At the top the neighbor above wraps to the bottom. The upward change
becomes $(3-7)/2=-2$, so the length falls to $\sqrt{13}$.
<!-- /shared -->

## Run the calculation

```js
import { operate2D } from '@nuthatch/math/operate2d'

const input = { rows: 3, cols: 3, real: [8, 11, 14, 4, 7, 10, 0, 3, 6] }
const gradient = mode => operate2D({
  operation: 'derivative', input, params: { mode }
}).real
const dx = gradient('x')
const dy = gradient('y')
const length = gradient('magnitude')
console.table([0, 1, 2].map(row => {
  const k = row * input.cols + 1
  return { Row: row, Right: dx[k], Up: dy[k], Magnitude: length[k] }
}))
```

<!-- shared:boundaries -->
## Boundary Conditions

With **circular (periodic) boundary conditions**, the left neighbor of
the first column is the last column. The top and bottom rows wrap in
the same way. If opposite edges do not join smoothly, the derivative
can show a strong change at the boundary.

If an axis has only one or two samples, both neighbors along that axis
are the same pixel. That direction contributes zero to the gradient.
The other direction can still contribute.
<!-- /shared -->

## Check the result

The vertical differences add to zero in a periodic column. Here the
positive center value cancels both negative edge values. The example uses
the array interface with the top row first. If the two physical pixel
spacings differ, divide each component by its own spacing before taking
the length.

See the [implementation](../src/operations2d/unary/Derivative2DOp.js) and the
[operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=derivative-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:derivative). Equations last checked by GPT-6.3 Astra Max on 2026-12-27. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
