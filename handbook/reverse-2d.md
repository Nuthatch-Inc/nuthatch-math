# 2D Reverse

<!-- Generated from Chirplet article metadata -->

## Summary

2D Reverse reflects both coordinates of each pixel about the image midpoint or the coordinate origin. The choice of center matters when the two points differ.

```math
g(x,y)=f(N_x-1-x,\;N_y-1-y)
```

## Parameters

- **Reverse about** — Choose Image midpoint or Indexed origin (circular).

## Properties

- **Self-inverse**: Applying twice restores the original.
- **Energy preserved**: Samples are rearranged without interpolation or amplitude changes.
- **Complex values preserved**: Both channels move together; no conjugation is applied.

---

<!-- End generated reference -->

<!-- shared:example -->
## Why does the choice of pivot change the result on an even grid?

Number a centered row of six samples from left to right, starting
with the value 1 in column 0. The midpoint lies at column 2.5 and
the indexed origin lies at column 3. Compare the two reversals.

| Column | Input | Midpoint | Origin |
| --- | --- | --- | --- |
| 0 | 1 | 6 | 1 |
| 1 | 2 | 5 | 6 |
| 2 | 3 | 4 | 5 |
| 3 | 4 | 3 | 4 |
| 4 | 5 | 2 | 3 |
| 5 | 6 | 1 | 2 |

For reflection about the midpoint, output column $m$ takes its
sample from $5-m$. For reflection about the indexed origin, use
$(6-m)\bmod6$. Column 3 stays fixed in the second case. Column 0
also stays fixed because it lies half a period from the origin. For
a two-dimensional field, apply each rule on both axes.
<!-- /shared -->

## Run the example

A single row isolates the horizontal effect of each choice of pivot.

```js
import { operate2D } from '@nuthatch/math/operate2d'

const input = { rows: 1, cols: 6, real: [1, 2, 3, 4, 5, 6], zeroCentered: true }
function reverse(about) {
  return operate2D({ operation: 'reverse', input, params: { about } }).real
}
const midpoint = reverse('midpoint')
const origin = reverse('origin')
console.table(input.real.map((Input, Column) => ({
  Column, Input, Midpoint: midpoint[Column], Origin: origin[Column]
})))
```

<!-- shared:midpoint -->
**Image midpoint** (the default) flips an image left-to-right and top-to-bottom. It rotates the
sample array by 180° about its geometric midpoint. With integer column and row
indices starting at zero, its exact mapping is

```math
g(x,y)=f(N_x-1-x,\;N_y-1-y).
```

The output has the same dimensions. There is no interpolation, cropping, or
complex conjugation. Centered versus corner indexing does not change which
pixels exchange places.
<!-- /shared -->

<!-- shared:origin -->
## Indexed origin (circular)

Reflection about the indexed origin gives $g(x,y)=f(-x,-y)$ on a periodic grid, as in a one-dimensional circular reversal.
For an ordinary sampled image, $x,y$ are offsets from the indexed zero. Coordinates wrap
independently on each axis. For an axis of length $N$ with zero at array index
$o$, output index $m$ reads input index $(2o-m)\bmod N$.

With **Center** indexing both mappings agree on odd-length axes. On a centered
four-sample row `[a,b,c,d]`, Image midpoint gives `[d,c,b,a]` and
Indexed origin gives `[a,d,c,b]`. With **Corner** indexing zero is at the
lower left for **Math** and the upper left for **Image**.

Both choices keep the output grid and its calibration. The indexed origin
can differ from physical zero. For an FFT with DC at the indexed origin,
circular reversal pairs opposite frequency bins without conjugating them.

After **Walsh–Hadamard**, Indexed origin uses the named **Sequency** or
**Hadamard** indices. For an $8\times4$ field of ones, the only nonzero
coefficient is $\sqrt{32}$ at mode $(0,0)$. Indexed origin keeps it there.
Image midpoint moves it to mode $(7,3)$.

To separate a field $f$ into parts even and odd under simultaneous inversion,
use Indexed origin to form $g$. Add $f+g$ or subtract $f-g$, then multiply by
$1/2$. The two parts sum to $f$.
<!-- /shared -->

See the [2D Reverse implementation](../src/operations2d/unary/Reverse2DOp.js) and the [2D operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=reverse-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-26, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:reverse). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
