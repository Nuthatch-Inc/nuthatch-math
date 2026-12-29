# USAF-Style Target

<!-- Generated from Chirplet article metadata -->

## Summary

A simplified pixel-based resolution chart with paired horizontal and vertical three-bar groups.

```math
w_g=\max\!\left(1,\left\lfloor w_0/2^g+1/2\right\rfloor\right),\quad f(c,r)=C\mathbf{1}_{(c,r)\in T}
```

## Parameters

- **Groups** ($G$) — Requested number of stacked groups, an integer from 1 to 32; only complete groups that fit vertically are drawn.
- **Start Bar Width** ($w_0$) — First bar width in pixels, an integer from 1 to 16384.
- **Contrast** ($C$) — Signed bar value on a zero background; the control ranges from -1 to 1.

---

<!-- End generated reference -->

<!-- shared:example -->
## How can you recover the bar width from one row of each group?

Use an 80 by 80 array with four groups, starting width 5 pixels
and contrast 1. Read the top row of each group. That row contains
a horizontal bar five widths long plus the tops of three vertical
bars, each one width across.

| Row | Sum | Width |
| --- | --- | --- |
| 8 | 40 | 5 |
| 43 | 24 | 3 |
| 64 | 8 | 1 |
| 71 | 8 | 1 |

Divide the row sum by 8. The resulting widths are 5, 3, 1 and 1.
The top row starts at index 8 and the next group starts seven
current bar widths lower. For this calculation both triplets must
fit across the image. A cropped vertical triplet would lower the sum.
<!-- /shared -->

## Run the example

The pattern uses top-to-bottom row indices starting at zero. This test
checks an integer chart layout, without calibrating a resolution scale.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real, cols } = generate2D({
  type: 'usaf-target', rows: 80, cols: 80,
  params: { groups: 4, startBarWidth: 5, contrast: 1 }
})
console.table([8, 43, 64, 71].map(Row => {
  const line = real.slice(Row * cols, (Row + 1) * cols)
  const Sum = line.reduce((s, a) => s + a, 0)
  return { Row, Sum, Width: Sum / 8 }
}))
```

<!-- shared:layout -->
## Pixel layout

Let $N_x,N_y$ be the array dimensions, and $(c,r)$ be integer column and row
indices from the top-left corner. The chart is a raster pattern. Changing
coordinate origin or Y-axis convention does not rearrange its pixels.

For requested groups $g=0,\ldots,G-1$, the integer bar width is

$$
w_g=\max\left(1,\left\lfloor\frac{w_0}{2^g}+\frac12\right\rfloor\right).
$$

For each group, divide the original width by $2^g$ and round once. Thus a starting width of 5 produces widths 5, 3, 1,
1, and so on. Widths stop shrinking at one pixel, so later groups can repeat.
The line-pair period within a triplet is $2w_g$ pixels, corresponding to
$1/(2w_g)$ cycles per pixel. Integer rounding means the frequency does not
necessarily double at every group.

Each bar is $5w_g$ pixels long. The two internal gaps have width $w_g$. The
vertical triplet starts $7w_g$ pixels to the right of the horizontal triplet.
The chart begins at column $\lfloor N_x/10\rfloor$ and row
$\lfloor N_y/10\rfloor$. Each next group starts $7w_g$ rows after the current
group's start.

A group is drawn only when all $5w_g$ rows fit, including an exact fit at the
last row. Drawing stops at the first group that does not fit. Bars extending
past the right edge are cropped. Consequently a very large starting width or
a very small array can produce an empty chart, and requesting more groups does
not guarantee more visible groups.
<!-- /shared -->

<!-- shared:values -->
## Sample values

Let $T$ be the union of the bar rectangles on that raster. The signal is

```math
f(c,r)=C\mathbf{1}_{(c,r)\in T}.
```

The background is zero. Here **contrast scales the bars**. Michelson contrast compares two intensity levels and has a different definition. At zero
the chart disappears. Negative values produce negative signal samples. A
physically displayed intensity would require nonnegative values.
<!-- /shared -->

See the [USAF-Style Target implementation](../src/signals/generators2d/optics/usafTarget.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=usaf-target) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:usaf-target). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
