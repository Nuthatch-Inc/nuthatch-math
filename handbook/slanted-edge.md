# Slanted Edge

<!-- Generated from Chirplet article metadata -->

## Summary

Gaussian-smoothed tilted edge for exploring edge-spread functions and directional MTF.

```math
E(x, y) = \tfrac{1}{2}\left[1 + C\,\operatorname{erf}\!\left(\frac{(x-x_0)\cos\theta + (y-y_0)\sin\theta - d}{\sqrt{2}\,\sigma}\right)\right]
```

## Parameters

- **Angle** ($\theta$) — Angle of the bright-side normal in degrees for positive contrast. A small slant gives successive rows different subpixel offsets.
- **Contrast** ($C$) — Signed contrast from −1 to 1. Positive values brighten toward the positive normal; negative values exchange the bright and dark sides.
- **Edge Position** ($d$) — Offset of the edge from center along its normal.
- **Edge Width** ($\sigma$) — Standard deviation of the Gaussian blur along the edge normal, in pixels.
- **Center X** ($x_0$) — Horizontal position of the coordinate center.
- **Center Y** ($y_0$) — Vertical position of the coordinate center.

---

<!-- End generated reference -->

<!-- shared:overview -->
A sharp boundary between two uniform regions becomes a smooth transition
when an imaging system blurs it. This example uses a Gaussian blur.
The resulting intensity profile is called the **edge-spread function**.
A slight tilt lets neighboring rows sample different positions along
the transition. That is why a slanted edge is useful for studying
resolution.
<!-- /shared -->

<!-- shared:example -->
## Which direction crosses the edge?

Start with a vertical edge centered at the origin. Set the contrast to 1
and the standard deviation of the blur to one pixel. At an angle of
0°, the intensity increases as you move to the right. At 90° the
intensity increases in the direction of positive $y$. The angle describes
the direction **perpendicular** to the edge, called its normal.

![At zero degrees three dots cross a vertical edge from left to right. At ninety degrees the same three intensity levels run up a column across a horizontal edge.](figures/slanted-edge-normal.svg)

| Distance | Along x at 0° | Along y at 90° |
| --- | --- | --- |
| -1 | 0.158655 | 0.158655 |
| 0 | 0.500000 | 0.500000 |
| 1 | 0.841345 | 0.841345 |

The arrows show the positive directions of the axes. Read the three
dots in the direction of each arrow. The center is halfway
between the dark and bright levels in both images. Rotation changes where
you take the readings. The amount of blur stays the same.
<!-- /shared -->

## Run the comparison

The origin of this 16 by 16 image is at row 8, column 8. The array
stores rows from top to bottom. With mathematical coordinates, moving
up by one pixel subtracts one from the row number.

```js
import { generate2D } from '@nuthatch/math/generate2d'

function edge(angle) {
  return generate2D({
    type: 'slanted-edge', rows: 16, cols: 16, zeroCentered: true, yAxisMode: 'math',
    params: { angle, sigma: 1, contrast: 1, centerX: 0, centerY: 0, edgePosition: 0 }
  }).real
}

const vertical = edge(0)
const horizontal = edge(90)
console.table([-1, 0, 1].map(d => ({
  Distance: d,
  'Along x at 0°': vertical[8 * 16 + (8 + d)],
  'Along y at 90°': horizontal[(8 - d) * 16 + 8]
})))
```

<!-- shared:definition -->
## Formula

Let $(x_0,y_0)$ be the reference point and $d$ the position of the edge
along its normal, in pixels. The signed distance from a sample to the
edge is

$$
u=(x-x_0)\cos\theta+(y-y_0)\sin\theta-d.
$$

For contrast $C$ between $-1$ and $1$ and a positive blur width $\sigma$
in pixels, the intensity is

```math
E(x,y)=\frac12\left[1+C\,\operatorname{erf}
\left(\frac{u}{\sqrt{2}\,\sigma}\right)\right].
```

The [error function](https://dlmf.nist.gov/7.2.E1) integrates a Gaussian.
At $u=0$ the intensity is exactly $1/2$. The limiting levels on the two
sides are $(1-C)/2$ and $(1+C)/2$. Reversing the sign of the contrast
exchanges the sides. At zero contrast the whole image is gray.

## Position and angle

Enter the angle in degrees. The calculation uses the equivalent angle
in radians. Positive rotation is counterclockwise when $y$ increases
upward and clockwise when $y$ increases downward. Moving the reference
point translates the coordinate system. Increasing $d$ moves the edge in
the direction of the normal.
<!-- /shared -->

<!-- shared:resolution -->
## From edge to resolution

Try a tilt of 5°. On each row the midpoint lies at a slightly different
horizontal position. Express each sample's position as its perpendicular
distance $u$ from the edge. Keep the sign so that the two sides stay
separate. Combining these samples across rows can reveal finer steps
in the transition than one row alone would show.

Differentiating the continuous profile along the normal gives the
**line-spread function**, which measures how rapidly the edge changes.

```math
\frac{dE}{du}=\frac{C}{\sqrt{2\pi}\,\sigma}
\exp\left(-\frac{u^2}{2\sigma^2}\right).
```

For nonzero contrast, divide this derivative by its integral $C$.
The magnitude of its Fourier transform gives the **modulation transfer
function** (MTF) in the direction of the normal. For the ideal Gaussian
blur and frequency $f$ in cycles per pixel,

$$
\operatorname{MTF}(f)=\exp(-2\pi^2\sigma^2 f^2).
$$

Increasing the blur reduces the contrast of fine detail. The Gaussian
response approaches zero at high frequencies without reaching a sharp
cutoff. A very narrow transition can still be undersampled.

In a camera measurement you also need to estimate the edge position and
account for noise, finite image size and the area over which each pixel
collects light. This example uses point samples. It illustrates the
principle behind a slanted-edge measurement. It cannot certify a camera
under ISO 12233 or determine the full two-dimensional MTF of an arbitrary
system from a single direction.
<!-- /shared -->

## How to check the implementation

For unit contrast, the values one standard deviation from the edge are
the normal cumulative distribution at $-1$ and $1$. They sum to 1. The
[edge calculation](../src/signals/generators2d/optics/slantedEdge.js)
uses the complementary error function to retain small values on the
dark side. The [derivation and accuracy tests](../methods/edge/README.md)
explain the approximations. The [graphics version](../src/shaders/slantedEdge.js)
uses single precision. The table checks the JavaScript image generator.

See [Gaussian](gaussian.md) to compare the width used for the blur with
the width parameter of the Gaussian signal generator.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=slanted-edge) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-28, for readability by GPT-6.1 Terra High on 2026-12-28, for illustrations by GPT-6.3 Astra Max on 2026-12-28, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:slanted-edge). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-28.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
