# Circular Triangle (CTRI)

<!-- Generated from Chirplet article metadata -->

## Summary

Normalized overlap of two circular apertures; a curved radial profile whose Fourier transform is proportional to SOMB².

```math
CTRI(r) = \begin{cases} \frac{2}{\pi}\left[\arccos(r) - r\sqrt{1-r^2}\right] & 0 \le r \lt 1 \\ 0 & r \ge 1 \end{cases}
```

## Parameters

- **Amplitude** ($A_0$) — Signed center value
- **Center X** ($x_0$) — Horizontal center position
- **Center Y** ($y_0$) — Vertical center position
- **Diameter Scale** ($d$) — Diameter of the source aperture; the CTRI support radius is d

## Properties

- CTRI(0) = 1
- Support radius: 1; support diameter: 2 (unscaled)
- Volume: $\pi/4$ (unscaled, unit peak)
- Autocorrelation of CYL divided by its area
- Fourier partner of SOMB²

---

<!-- End generated reference -->

<!-- shared:example -->
## How much do two disks overlap when their centers are one radius apart?

Give both disks diameter 4. For each displacement $(x,y)$, divide the
area in common by the area of one disk. The displacement $(2,0)$
puts each center on the other disk’s edge.

| x | y | Fraction |
| --- | --- | --- |
| 0 | 0 | 1.000000 |
| 2 | 0 | 0.391002 |
| 0 | 2 | 0.391002 |
| 4 | 0 | 0 |

At this distance the overlap consists of two 120° sectors with
their triangular parts removed. Each sector has area $4\pi/3$ and
each triangle has area $\sqrt{3}$. Dividing the remaining area by
$4\pi$ gives $2/3-\sqrt{3}/(2\pi)$, about 0.391. The calculation
uses continuous disk geometry before sampling the resulting profile.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'ctri', rows: 16, cols: 16,
  params: { width: 4 }
})
const points = [[0, 0], [2, 0], [0, 2], [4, 0]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Fraction: real[i] }
}))
```

<!-- shared:definition -->
## Definition

The **CTRI** (Circular Triangle) function is the normalized overlap area of two
unit-diameter disks whose centers are separated by distance $r$.

```math
CTRI(r) = \begin{cases}
\frac{2}{\pi}\left[\arccos(r) - r\sqrt{1-r^2}\right] & 0\le r\lt1\\ 0 & r\ge1
\end{cases}
```

The inverse cosine and square root are evaluated only inside the support.

## Derivation as Overlap Area

At $r=0$ the disks coincide and their shared area is $\pi(1/2)^2=\pi/4$.
At $r=1$ they touch at one point and the shared area is zero.
Divide by the area at zero displacement to normalize the peak.

$$
CTRI(r)=\frac{\text{overlap area}}{\pi/4}
$$

## Shape

The slope of CTRI changes continuously within the overlap region. The
profile drops steeply near $r=0$ and levels off near $r=1$. A product
of 1D triangle functions has straight sides along its coordinate axes.

## Autocorrelation Relationship

$$
CTRI(r) = \frac{4}{\pi}\left(CYL\star\star CYL\right)(r)
$$

Here $\star\star$ denotes continuous 2D autocorrelation. The disk's raw
autocorrelation is $\pi/4$ at zero displacement. Dividing by that area gives
CTRI's unit peak. A unit-width rectangle has area 1, so its analogous 1D
identity needs no extra factor.

$$
TRI(x) = RECT(x) \star RECT(x)
$$

## Fourier Transform

```math
\mathcal{F}\{CTRI(r/d)\} = \frac{\pi d^2}{4} \cdot SOMB^2(d\rho)
```

Frequencies are in cycles per coordinate unit. The centered **disk** of
diameter $d$ has Fourier transform $(\pi d^2/4)SOMB(d\rho)$. Squaring this for the raw
autocorrelation and then dividing by the disk area gives the factor above.
It is proportional to $d^2$ because CTRI is peak-normalized.
For $f(x,y)=A_0CTRI(r/d)$ with center $(x_0,y_0)$, the complete pair is

$$
\widehat f(\xi,\eta)=A_0\frac{\pi d^2}{4}
e^{-2\pi\mathrm{i}(x_0\xi+y_0\eta)}SOMB^2(d\rho),
\qquad \rho=\sqrt{\xi^2+\eta^2}.
$$

Here $SOMB(q)=2J_1(\pi q)/(\pi q)$ with $SOMB(0)=1$. Finite sampled FFTs also depend on grid
spacing, truncation and normalization.

## Volume

```math
\iint CTRI(r) \, dx\,dy = \frac{\pi}{4}
```

## Scaled Form

$$
f(x,y)=A_0CTRI(r/d),\qquad r=\sqrt{(x-x_0)^2+(y-y_0)^2}
$$

The diameter scale $d$ is the diameter of the source disk, and the
radius of the CTRI support. The support diameter is $2d$ and the continuous
signed volume is $A_0\pi d^2/4$.

Amplitude and center coordinates must be finite, and $d$ must be positive.
Changing the center translates the entire circular profile without changing
the radial shape or its support radius.
<!-- /shared -->

See the [Circular Triangle (CTRI) implementation](../src/signals/generators2d/circularTriangleProfile.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=ctri) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:ctri). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
