# Zernike Polynomials

<!-- Generated from Chirplet article metadata -->

## Summary

Orthogonal polynomials on the unit disk; standard basis for optical aberrations.

```math
Z_n^m(r,\theta) = R_n^{|m|}(r) \cdot \begin{cases} \cos(m\theta) & m \geq 0 \\ \sin(|m|\theta) & m \lt 0 \end{cases}
```

## Parameters

- **Amplitude** ($A_0$) — Coefficient multiplying the unnormalized polynomial
- **Center** ($x_0, y_0$) — Disk center in sample coordinates
- **Radius** ($R$) — Disk radius in samples. The default is half the shorter grid dimension.
- **Radial Order** ($n$) — Integer polynomial degree from 0 through 8
- **Azimuthal Order** ($m$) — Angular frequency (-n ≤ m ≤ n, same parity as n)

## Properties

- Orthogonal over unit disk
- Support: $r \leq 1$
- Orders 0–8 provide 45 modes from the complete disk basis
- Directly related to Seidel aberrations

---

<!-- End generated reference -->

<!-- shared:example -->
## Where does the defocus mode change sign inside a pupil?

Set the pupil radius to 4 samples and choose radial order 2 and
azimuthal order 0. Use unit amplitude. The unnormalized defocus
polynomial is $2r^2-1$, where $r$ measures distance in pupil radii.

| x | y | Defocus |
| --- | --- | --- |
| 0 | 0 | -1.000000 |
| 2 | 0 | -0.500000 |
| 2 | 2 | 0.000000 |
| 3 | 0 | 0.125000 |
| 4 | 0 | 1.000000 |
| 5 | 0 | 0 |

Inside the disk the value is $(x^2+y^2)/8-1$. At $(2,2)$ the
squared distance is 8, giving an exact zero. At the edge $r=1$ the
polynomial reaches 1. The next sample is zero because the pupil ends
there. Scaling this mode to unit mean square multiplies the nonzero
values by $\sqrt{3}$ while preserving the circle of zeros.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'zernike', rows: 16, cols: 16,
  params: { radius: 4, radialOrder: 2, azimuthalOrder: 0 }
})
const points = [[0, 0], [2, 0], [2, 2], [3, 0], [4, 0], [5, 0]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Defocus: real[i] }
}))
```

<!-- shared:definition -->
## Definition

The **Zernike polynomials** $Z_n^m(r, \theta)$ are the product of a radial polynomial and an angular function.

$$
Z_n^m(r, \theta) = R_n^{|m|}(r) \cdot \Theta_m(\theta)
$$

For a disk centered at $(x_0,y_0)$ with radius $R$, the generated signal is

```math
f(x,y)=\begin{cases}
A_0 Z_n^m(r,\theta), & r\leq1,\\ 0, & r\gt1,
\end{cases}
\qquad
r=\frac{\sqrt{(x-x_0)^2+(y-y_0)^2}}{R},\quad
\theta=\mathrm{atan2}(y-y_0,x-x_0).
```

The disk edge is included at full polynomial value. At the center the angle
may be taken as zero. All modes with nonzero $m$ have zero radial factor there.
The radius is measured in samples along both axes. On a $64\times32$ grid
the default radius is 16. With corner indexing, $(0,0)$ is a corner, so only
part of a disk centered there lies on the grid. For a disk that fits, try
$(32,16)$ and radius 12. Tilt Y ($n=1,m=-1$) increases in the direction of
positive $y$ at amplitude 1. A finite raster only approximates continuous
orthogonality.
<!-- /shared -->

<!-- shared:modes -->
### Radial Polynomial

$$
R_n^{|m|}(r) = \sum_{k=0}^{(n-|m|)/2} \frac{(-1)^k (n-k)!}{k! \left(\frac{n+|m|}{2}-k\right)! \left(\frac{n-|m|}{2}-k\right)!} r^{n-2k}
$$

### Angular Function

```math
\Theta_m(\theta) = \begin{cases} \cos(m\theta) & m \geq 0 \\ \sin(|m|\theta) & m \lt 0 \end{cases}
```

## Low-Order Zernike Polynomials

These are the **unnormalized** modes generated at amplitude 1.

| $n$ | $m$ | Name            | $Z_n^m(r,\theta)$             |
| --- | --- | --------------- | ----------------------------- |
| 0   | 0   | Piston          | $1$                           |
| 1   | −1  | Tilt Y          | $r\sin\theta$                |
| 1   | +1  | Tilt X          | $r\cos\theta$                |
| 2   | −2  | Astigmatism 45° | $r^2\sin(2\theta)$    |
| 2   | 0   | Defocus         | $2r^2-1$            |
| 2   | +2  | Astigmatism 0°  | $r^2\cos(2\theta)$    |
| 3   | −1  | Coma Y          | $(3r^3-2r)\sin\theta$ |
| 3   | +1  | Coma X          | $(3r^3-2r)\cos\theta$ |
| 4   | 0   | Spherical       | $6r^4-6r^2+1$       |

## Normalization Convention

The generator uses **unnormalized** Zernike polynomials, as in the table above.
A common optics convention scales each mode to unit mean square over the disk.
Multiply by $\sqrt{n+1}$ for $m=0$, or $\sqrt{2n+2}$ otherwise. For example,
unit-mean-square defocus is $\sqrt{3}(2r^2-1)$. To generate that form, set
Amplitude to $\sqrt{3}$. This scaling changes the coefficient interpretation
while preserving the spatial shape.

## Orthogonality

```math
\int_0^{2\pi}\!\int_0^1 Z_n^m(r,\theta) Z_{n'}^{m'}(r,\theta) \, r\,dr\,d\theta = \frac{\pi(1+\delta_{m0})}{2(n+1)} \delta_{nn'} \delta_{mm'}
```

for the unnormalized modes. In particular, piston has
squared norm $\pi$, and unnormalized defocus has squared norm $\pi/3$.
Multiplication by $\sqrt{2(n+1)/(1+\delta_{m0})}$ gives unit **mean square**
over the disk. For unit integral of the square instead,
divide that factor by $\sqrt{\pi}$.

The [OpenMC Zernike reference](https://docs.openmc.org/en/latest/pythonapi/generated/openmc.ZernikeFilter.html)
also states the distinct $m=0$ norm.

## Connection to Optical Aberrations

| Zernike Mode  | Aberration | Effect           |
| ------------- | ----------------- | ---------------- |
| $Z_2^0$       | Defocus           | Blur             |
| $Z_2^{\pm 2}$ | Astigmatism       | Different focal positions along perpendicular axes |
| $Z_3^{\pm 1}$ | Coma              | Comet-shaped PSF |
| $Z_4^0$       | Spherical         | Halo             |
| $Z_3^{\pm 3}$ | Trefoil           | 3-fold symmetry  |

For a clear circular pupil with only astigmatism in the phase, the point
spread function (PSF) looks the same after a quarter turn. That turn
reverses the sign of the phase. The pupil is even, so its Fourier field
becomes the complex conjugate and its intensity stays the same. Adding
defocus can stretch the spot along one axis.
<!-- /shared -->

See the [Zernike Polynomials implementation](../src/signals/generators2d/polar.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=zernike) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:zernike). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
