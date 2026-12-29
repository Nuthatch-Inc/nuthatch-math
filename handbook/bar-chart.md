# Bar Chart (Resolution)

<!-- Generated from Chirplet article metadata -->

## Summary

Frequency-varying bar pattern for resolution testing; alternating bright and dark bars at increasing spatial frequencies.

```math
f=A_0\sum_{g,k}\mathbf{1}_{[s_g+2kw_g,\,s_g+(2k+1)w_g)}(t)\mathbf{1}_{|v|\le h/2}
```

## Parameters

- **Amplitude** ($A_0$) — Amplitude of the bright bars
- **Center X** ($x_0$) — Horizontal center of the pattern
- **Center Y** ($y_0$) — Vertical center of the pattern
- **Initial Bar Width** ($w_0$) — Width of the widest (lowest frequency) bars
- **Number of Groups** ($N$) — Number of frequency groups in the chart
- **Height** ($h$) — Vertical extent of the bars
- **Bars per Group** ($n$) — Number of bright bars per frequency group
- **Rotation** ($\phi$) — Rotation angle

---

<!-- End generated reference -->

<!-- shared:example -->
## How does the second group fit the same number of bars in half the space?

Make two groups of two bright bars. Give the first group bar width
2 and the second bar width 1. Use unit amplitude, height 4 and zero
rotation. Read along the center row.

| x | y | Amplitude |
| --- | --- | --- |
| -7 | 0 | 1 |
| -6 | 0 | 1 |
| -5 | 0 | 0 |
| -3 | 0 | 1 |
| 3 | 0 | 1 |
| 4 | 0 | 0 |
| 5 | 0 | 1 |
| 6 | 0 | 0 |

The groups span 8 and 4 pixels including the dark spaces. A gap of
2 pixels gives a total width of 14. The first group begins at $x=-7$
and the second at $x=3$. Each bright bar includes its left edge.
The second group has a two-pixel period, the shortest period that
can alternate bright and dark samples on this grid.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'bar-chart', rows: 16, cols: 16,
  params: { numGroups: 2, numBars: 2, barWidth: 2, height: 4 }
})
const points = [[-7, 0], [-6, 0], [-5, 0], [-3, 0], [3, 0], [4, 0], [5, 0], [6, 0]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Amplitude: real[i] }
}))
```

<!-- shared:definition -->
## Exact pattern

Translate by $(x_0,y_0)$ and rotate into the pattern's local coordinates.

$$
u=(x-x_0)\cos\phi+(y-y_0)\sin\phi,\qquad
v=-(x-x_0)\sin\phi+(y-y_0)\cos\phi.
$$

Let $G$ be Number of Groups, $B$ be Bars per Group, and $w_0$ be Initial Bar
Width. Group $g=0,\ldots,G-1$ uses width $w_g=w_0/2^g$. Each group has $B$
bright bars and $B$ equally wide dark spaces, ending with a dark space. There
is an additional gap of width $w_0$ between groups. Thus

$$
W=w_0\left[4B(1-2^{-G})+G-1\right],\qquad
s_g=w_0\left[4B(1-2^{-g})+g\right].
$$

$W$ is the total width and $s_g$ is the start of group $g$, measured from the
pattern's left edge. With $t=u+W/2$, the sampled signal is

```math
f(x,y)=A_0\sum_{g=0}^{G-1}\sum_{k=0}^{B-1}
\mathbf{1}_{s_g+2kw_g\le t\lt s_g+(2k+1)w_g}
\,\mathbf{1}_{|v|\le h/2}.
```

A bar includes its left edge and excludes its right edge. Both vertical ends
are included. These are point-sample conventions. A product of half-valued
RECT functions would give different values exactly on boundaries. The bright
intervals do not overlap. Negative amplitude produces negative-valued bars,
and amplitude zero produces the zero signal.

## Frequency progression

Each bright/dark pair has period $2w_g$, so its fundamental spatial frequency
is $1/(2w_g)$ cycles per coordinate unit. **Each group doubles the frequency**
(one octave), with 50% duty cycle within the group. Use the pattern for qualitative resolution tests. A complete USAF 1951 or
ISO 12233 chart has additional layout requirements.
<!-- /shared -->

See the [Bar Chart (Resolution) implementation](../src/signals/generators2d/barChart.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=bar-chart) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:bar-chart). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
