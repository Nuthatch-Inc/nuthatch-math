# 2D Circular Shift

<!-- Generated from Chirplet article metadata -->

## Summary

A circular shift moves an image horizontally or vertically, or in both directions. Pixels that cross one edge reappear at the opposite edge.

```math
g(x,y) = f\!\left((x - \Delta x) \bmod N_x,\; (y - \Delta y) \bmod N_y\right)
```

## Parameters

- **Shift X** ($\Delta x$) — Whole pixels. Positive moves right.
- **Shift Y** ($\Delta y$) — Whole pixels. Positive moves up.

## Properties

- Circular: pixels that shift past one edge wrap to the opposite edge
- Values are unchanged; only positions are rearranged
- Works on any signal dimensions
- The editor accepts whole-pixel shifts only

---

<!-- End generated reference -->

<!-- shared:example -->
## Where does the top-right corner go after a shift right and up?

Write the numbers 1 through 12 across three rows of four, beginning
in the top left. Shift every sample one column right and one row up.
Follow the two edge columns. The row numbers in this table start at
zero at the top.

| Row | Left | Right |
| --- | --- | --- |
| 0 | 8 | 7 |
| 1 | 12 | 11 |
| 2 | 4 | 3 |

The top row wraps to the bottom. Within that row the value 4
crosses the right edge and becomes the first entry. The new bottom
row therefore reads $4,1,2,3$. Subtracting one from each column
index and adding one to each top-down row index locates the source
of any output sample, with wrapping modulo 4 and 3 respectively.
<!-- /shared -->

## Run the example

A positive vertical shift moves samples upward, toward smaller row
indices in the top-first array. The formula below counts upward.

```js
import { operate2D } from '@nuthatch/math/operate2d'

const input = { rows: 3, cols: 4, real: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] }
const { real, cols } = operate2D({
  operation: 'shift', input, params: { shiftX: 1, shiftY: 1 }
})
console.table([0, 1, 2].map(Row => ({
  Row, Left: real[Row * cols], Right: real[(Row + 1) * cols - 1]
})))
```

<!-- shared:definition -->
## Mathematical Definition

For each output pixel, the formula tells you which input pixel to copy.
Count columns $x$ to the right and rows $y$ **up from the lower left**,
starting at zero. The image has $N_x$ columns and $N_y$ rows. Subtract
the shifts $\Delta x$ and $\Delta y$, then wrap each index at its own
axis length.

```math
g(x,y) = f\!\left((x - \Delta x) \bmod N_x,\; (y - \Delta y) \bmod N_y\right)
```
<!-- /shared -->

<!-- shared:properties -->
## How to undo a circular shift

- Each pixel that moves past one edge wraps to the opposite edge.
- Each input pixel maps to exactly one output pixel without interpolation.
- A shift by $(\Delta x, \Delta y)$ followed by $(-\Delta x, -\Delta y)$
  restores the original signal.
<!-- /shared -->

See the [2D Circular Shift implementation](../src/operations2d/unary/Shift2DOp.js) and the [2D operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=shift-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:shift). Equations last checked by GPT-6.3 Astra Max on 2026-12-27. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
