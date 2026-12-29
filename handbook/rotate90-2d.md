# Rotate 90°

<!-- Generated from Chirplet article metadata -->

## Summary

Rotate 90° turns an image by a quarter turn without interpolation. The image width and height exchange places.

```math
\text{rot}_{90}^{\text{CW}}(f)(x,y) = f(N_x - 1 - y,\; x)
```

## Parameters

- **Direction** — Clockwise or counter-clockwise.

## Properties

- Exact pixel remapping — no interpolation
- Rectangular signals swap width and height
- Values are unchanged; only positions are rearranged
- Two turns in the same direction equal a 180° rotation

---

<!-- End generated reference -->

<!-- shared:example -->
## How can you tell clockwise from counterclockwise on a rectangular array?

Use the top row $1,2,3$ and the bottom row $4,5,6$.
A quarter turn in either direction gives three rows and two columns.
Read the table from row zero at the top and column zero at the left.

| Row | Column | Clockwise | Counterclockwise |
| --- | --- | --- | --- |
| 0 | 0 | 4 | 3 |
| 0 | 1 | 1 | 6 |
| 1 | 0 | 5 | 2 |
| 1 | 1 | 2 | 5 |
| 2 | 0 | 6 | 1 |
| 2 | 1 | 3 | 4 |

The original left column becomes the top row after a clockwise
turn. Its bottom value 4 moves to the top left. A counterclockwise
turn takes the original right column to the top, starting with 3.
Each output still contains each of the six original values exactly
once. No interpolation is necessary.
<!-- /shared -->

## Run the example

The [shape calculation](../src/operate2d.js) determines the output
dimensions. The example then applies the two index formulas directly
in top-down row order. It provides a numerical reference for the
WebGL texture operation without running the shader.

```js
import { operationShape2D } from '@nuthatch/math/operate2d'

const input = { rows: 2, cols: 3, real: [1, 2, 3, 4, 5, 6] }
const { rows, cols } = operationShape2D({ operation: 'rotate90', input })
const at = (row, col) => input.real[row * input.cols + col]
console.table(Array.from({ length: rows * cols }, (_, i) => {
  const Row = Math.floor(i / cols)
  const Column = i % cols
  const Clockwise = at(input.rows - 1 - Column, Row)
  const Counterclockwise = at(Column, input.cols - 1 - Row)
  return { Row, Column, Clockwise, Counterclockwise }
}))
```

<!-- shared:definition -->
## Mathematical Definition

Each formula tells you which input pixel to copy into output pixel
$(x,y)$. Count right and up from zero at the bottom left. This formula counts rows upward, whereas the table starts at the top.

**Clockwise**

```math
\text{rot}_{90}^{\text{CW}}(f)(x,y) = f(N_x - 1 - y,\; x)
```

**Counter-clockwise**

```math
\text{rot}_{90}^{\text{CCW}}(f)(x,y) = f(y,\; N_y - 1 - x)
```

Here $N_x$ and $N_y$ are the input width and height. The output width is $N_y$
and its height is $N_x$. The pivot is the geometric midpoint of the image.
<!-- /shared -->

<!-- shared:properties -->
## How repeated turns affect a rectangular image

- Each input pixel maps to exactly one output pixel. The turn preserves
  every sample value without interpolation.
- An $N_x$ by $N_y$ input becomes $N_y$ by $N_x$.
- Two clockwise turns produce a 180° rotation. Four return the image to
  its original orientation.
<!-- /shared -->

See the [Rotate 90° implementation](../src/operations2d/unary/Rotate902DOp.js) and the [2D operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=rotate90-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:rotate90). Equations last checked by GPT-6.3 Astra Max on 2026-12-27. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
