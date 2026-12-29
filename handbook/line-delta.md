# Line Delta (2D)

<!-- Generated from Chirplet article metadata -->

## Summary

A finite-width straight line. Its ideal line-delta counterpart is an integration kernel used in the Radon transform.

$$
f(x,y)=A_0 c_\Delta(|(x-x_0)\cos\phi+(y-y_0)\sin\phi|)
$$

## Parameters

- **Amplitude** ($A_0$) — Signed value at full coverage
- **Center X** ($x_0$) — Horizontal position of a point on the line
- **Center Y** ($y_0$) — Vertical position of a point on the line
- **Rotation** ($\phi$) — Direction perpendicular to the line (radians). At φ = 0 the line is vertical; at φ = π/2 horizontal.
- **Thickness** ($\Delta$) — Line width in pixels
- **Smooth Edge** ($smooth$) — When enabled, applies a 1-pixel smoothstep transition at the line edges for antialiasing

## Properties

- The strip extends along a straight line until the grid crops it
- Constant signed amplitude on fully covered samples; no radial falloff
- Finite sampled strip, not a unit-normalized Dirac distribution
- Cropping to the signal grid gives a finite sum

---

<!-- End generated reference -->

<!-- shared:example -->
## How does smoothing change a line that falls between two columns?

Place a vertical line at $x=1/4$. Give it width 1 and amplitude 1.
The centers of columns at $x=0$ and $x=1$ lie $1/4$ and $3/4$ pixel
from the line. Compare a hard threshold with a smooth edge.

| x | Hard | Smooth |
| --- | --- | --- |
| -1 | 0 | 0 |
| 0 | 1 | 0.843750 |
| 1 | 0 | 0.156250 |
| 2 | 0 | 0 |

A hard edge includes distances up to $1/2$. For this width the smooth
coverage is $1-3d^2+2d^3$ for distances $0\le d\le1$ and zero beyond.
The two nonzero values happen to add to 1 in this example. This
distance rule does not guarantee a prescribed sum for arbitrary
orientations and widths.
<!-- /shared -->

## Run the example

The origin sits in row 4 and column 4. The default rotation of zero
points the normal along the horizontal axis.

```js
import { generate2D } from '@nuthatch/math/generate2d'

function strip(smoothEdge) {
  return generate2D({
    type: 'line-delta', rows: 8, cols: 8,
    params: { centerX: 0.25, thickness: 1, smoothEdge }
  }).real
}

const hard = strip(false)
const smooth = strip(true)
console.table([-1, 0, 1, 2].map(x => {
  const i = 4 * 8 + 4 + x
  return { x, Hard: hard[i], Smooth: smooth[i] }
}))
```

<!-- shared:definition -->
## Definition

The generator samples a strip of thickness $\Delta$ around the line through
$(x_0,y_0)$ with normal $(\cos\phi,\sin\phi)$. **Amplitude** scales its
coverage. For a hard-edged strip,
the continuous integral across its width is $A_0\Delta$.

The following equations describe the **ideal zero-width line distribution**.
Their exact sifting identities do not apply to a finite-width sampled strip.

The ideal **line delta** along the $y$-axis has the form

$$
m_1[x,y] = \delta[x] \cdot 1[y]
$$

The factor $1[y]$ gives this distribution unit weight per unit length along
the $y$-axis.

## Rotated Line Delta

For a line through the origin whose normal makes an angle $\phi$ with the
positive $x$-axis, the distribution is

$$
m_2[x,y] = \delta[\underline{\mathbf{r}} \bullet \underline{\hat{\mathbf{p}}}] \cdot 1[\underline{\mathbf{r}} \bullet \underline{\hat{\mathbf{p}}}^{\perp}]
$$

The vectors obey the following relations.

- $\underline{\hat{\mathbf{p}}} = (\cos\phi, \sin\phi)$
- $\underline{\mathbf{r}} \bullet \underline{\hat{\mathbf{p}}} = x\cos\phi + y\sin\phi$

Its support is the line $x\cos\phi + y\sin\phi = 0$, perpendicular to $\underline{\hat{\mathbf{p}}}$.

## Sifting Property

Integrating a 2D function against the line delta sums its values along one
line. For the $y$-axis,

```math
\iint_{-\infty}^{+\infty} f[x,y] \cdot (\delta[x] \cdot 1[y]) \, dx\,dy = \int_{-\infty}^{+\infty} f[0,y] \, dy
```

The result is the signed integral of that profile.

## Translated Line Delta

A line delta at distance $p_0$ from the origin has the form

$$
m_4[x,y] = \delta[p_0 - \underline{\mathbf{r}} \bullet \underline{\hat{\mathbf{p}}}] \cdot 1[\underline{\mathbf{r}} \bullet \underline{\hat{\mathbf{p}}}^{\perp}]
$$

This represents a line perpendicular to $\underline{\hat{\mathbf{p}}}$ at signed distance $p_0$.

## Slope-Intercept Form

For a line with slope $s$ and $y$-intercept $b$, the scaling identity gives

$$
\delta[y - (sx + b)] = \frac{1}{\sqrt{1+s^2}} \delta\left[\frac{y - sx - b}{\sqrt{1+s^2}}\right]
$$

## Angular Form

In polar coordinates, for $r\gt0$,

$$
\delta(r\cos(\theta-\phi))=\frac{1}{r}\left[
\delta_{2\pi}(\theta-\phi-\pi/2)+\delta_{2\pi}(\theta-\phi+\pi/2)\right]
$$

For $r\gt0$, both opposite rays contribute. Here $\delta_{2\pi}$ is the periodic
angular delta. The factor $1/r$ converts angular density to unit line density.
The sampled strip keeps its amplitude along the line.

## Connection to Radon Transform

The line delta is fundamental to the **Radon transform**, which integrates a function along lines at all positions and angles.

```math
\mathcal{R}\{f\}(p, \phi) = \iint f[x,y] \cdot \delta[p - \underline{\mathbf{r}} \bullet \underline{\hat{\mathbf{p}}}] \, dx\,dy
```

## Volume

The ideal full line has infinite total mass. The displayed strip is cropped to
the finite signal grid and has a finite sampled sum.

```math
\iint_{-\infty}^{+\infty} \delta[x] \cdot 1[y] \, dx\,dy = 1 \cdot \infty = \infty
```
<!-- /shared -->

See the [Line Delta (2D) implementation](../src/signals/generators2d/delta.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=line-delta) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:line-delta). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
