# Hankel transform

<!-- Generated from Chirplet article metadata -->

## Summary

The Hankel transform relates a radial profile to its spatial frequency spectrum. For a circularly symmetric field, the order-zero transform gives the radial profile of the 2D Fourier transform.

```math
\begin{gathered}
q=2\pi |k|/N\\ w(r)=g(r)J_0(qr)\\ F[k]=2\pi\\ \times\int_0^{N/2}w(r)\,r\,dr
\end{gathered}
```

## Parameters

- **Direction** — Forward starts with a radial profile. Inverse starts with a radial spectrum.
- **Angular order** ($m$) — Number of cycles in a full turn. Zero describes a circularly symmetric field.

---

<!-- End generated reference -->

<!-- shared:overview -->
For a circularly symmetric pattern, every point at a given distance
from the center has the same value. A line through the center therefore
tells you how the field varies with radius. The Hankel transform uses
this radial profile to calculate the frequency content. If you choose
a nonzero angular order, the profile still describes the variation with
radius. The angular order tells you how many cycles the pattern completes
in one turn around the center.
<!-- /shared -->

<!-- shared:example -->
## Find a sign change in a disk spectrum

A horizontal line through a uniformly bright disk gives a rectangular
profile. Take 64 samples across the center, with spacing 1, and set the
height to 1. Compare disks of radii 4.5 and 8.5. In each case the boundary
falls between samples. Use the forward transform with angular order zero.

To compare the widths, divide each spectrum by its own value at bin
zero. Both curves in the figure then start at 1. The circles and squares
show the sampled values. The table below gives the original coefficients
before this division.

![The first negative sample occurs at bin 9 for radius 4.5 and bin 5 for radius 8.5. Open circles mark positive real values and filled squares mark negative values near each crossing.](figures/hankel-disk.svg)

| Bin | Radius 4.5 | Radius 8.5 |
| --- | --- | --- |
| 0 | 63.617251 | 226.980069 |
| 4 | 41.813197 | 27.881575 |
| 5 | 31.949369 | -14.045504 |
| 8 | 4.427817 | -6.973060 |
| 9 | -1.820592 | 8.330114 |

Bin zero measures the area of the disk, $\pi R^2$. A larger disk has a
higher central peak and a narrower central lobe. For radius 4.5 the first
zero lies between bins 8 and 9. Increasing the radius to 8.5 moves that
zero between bins 4 and 5. The **real part** reveals each change of sign.
The magnitude alone hides it.
<!-- /shared -->

## Run the comparison

Each row of the transform matrix gives the weights for one output bin.
Multiply the samples by those weights and add the products. This example
reads five rows directly, so it works without OpenCV. For an entire
profile use [the Hankel operation](../OPERATIONS_1D.md#optional-transforms)
with OpenCV.js.

```js
import { generate1D } from '@nuthatch/math/generate1d'
import { matrix1D } from '@nuthatch/math/matrices'

const matrix = matrix1D({
  operation: 'hankel', dimension: 64, zeroCentered: true,
  params: { direction: 'forward', order: 0 }
})
function disk(radius) {
  return generate1D({
    type: 'rectangle', dimension: 64, zeroCentered: true,
    params: { amplitude: 1, center: 0, width: radius }
  }).real
}

function atBin(profile, k) {
  const row = matrix.rowOrigin + k
  return profile.reduce((sum, value, column) =>
    sum + value * matrix.read(row, column).real, 0)
}

const small = disk(4.5)
const large = disk(8.5)
console.table([0, 4, 5, 8, 9].map(k => ({
  Bin: k, 'Radius 4.5': atBin(small, k), 'Radius 8.5': atBin(large, k)
})))
```

<!-- shared:rings -->
## How the input defines the field

The input is a **diameter** sampled at unit intervals in space or in bins.
At radius $\ell$ the value is the even part
$g_\ell=(f[\ell]+f[-\ell])/2$. An odd profile cancels.
If you supply only the positive side, zero values on the negative side
halve the paired samples. For a radial profile, enter matching values on
both sides of zero.

Indices are relative to the chosen origin and wrap modulo $N$. With
zero indexing, samples 1 and $N-1$ form the first pair. The origin and
the far endpoint of an even-length diameter each count once.

Each sample represents a constant ring from $a=\max(0,\ell-1/2)$ to
$b=\min(N/2,\ell+1/2)$. The field is zero beyond radius $N/2$. A half-height
Rectangle edge at an integer radius therefore makes a half-bright ring.
Use a half-integer width for a hard edge between rings.

## Read the forward result

This order-zero Hankel transform uses the two-dimensional Fourier
convention with frequency in cycles per sample. The signed bin $k$
represents radial frequency $\rho=|k|/N$. With zero indexing, subtract
$N$ from bin numbers above $N/2$ to obtain $k$. For example, bin 63
on a 64-sample grid represents the same radial frequency as bin 1.
The output has the original length and origin. Real and imaginary values
transform separately. There is no FFT divisor.

Let $g(r)$ be the value in the ring containing radius $r$. The forward
coefficient at order zero is

```math
F[k]=2\pi\int_0^{N/2}g(r)J_0(2\pi\rho r)\,r\,dr.
```

The function $J_0$ is the Bessel function of the first kind of order zero.
The factor $2\pi r$ accounts for the circumference of each thin ring.
At zero frequency a ring's weight is its area $\pi(b^2-a^2)$. At other
frequencies its weight is

$$
\frac{bJ_1(2\pi\rho b)-aJ_1(2\pi\rho a)}{\rho}.
$$

The two samples in a pair each contribute half that weight. For physical
sample spacing $d$, read frequency as $\rho/d$ and multiply the output by
$d^2$ for area in those units.

To compare the result with a 2D FFT, first undo any FFT normalization
and use the same pixel area. The two calculations can still differ
because the Hankel transform integrates rings while the FFT uses samples
on a square grid. For example, center a disk of radius 4.5 on a pixel of
a $64\times64$ grid with unit spacing. Give a pixel the value 1 if its
center falls inside the disk and 0 otherwise. The raw FFT at bin zero
counts 69 bright pixels. The Hankel transform gives the continuous disk
area, about 63.62. The difference comes from how the two models describe
the boundary.

## What Inverse computes

Each spectral ring extends from $a/N$ to $b/N$ cycles per sample.
The last ring ends at half a cycle per sample. Let $F(\rho)$ be the
constant value in each ring. At spatial sample $n$ the result is

```math
\begin{gathered}
v(\rho)=F(\rho)J_0(2\pi n\rho)\\ \tilde g[n]=2\pi\int_0^{1/2}v(\rho)\,\rho\,d\rho.
\end{gathered}
```

Putting $\rho=k/N$ gives $`\rho\,d\rho=k\,dk/N^2`$. In the inverse matrix the
input columns are now bins, the output rows are samples and each forward
weight is divided by $N^2$. The kernel is real and even, so both channels
use the same weights. If you multiplied a forward spectrum by $d^2$ for
physical units, divide by $d^2$ before using Inverse.

Both directions support up to 2,048 samples at order zero.
<!-- /shared -->

<!-- shared:angular -->
## Angular dependence of the field

For a field $g(r)\cos(m\theta+\alpha)$ the spectrum is
$F_m(\rho)\cos(m\varphi+\alpha)$, with $\varphi$ the frequency angle.
For a sine or complex angular exponential, keep that angular factor
instead. Orders $+m$ and $-m$ share the same radial multiplier.
Use the nonnegative integer $m$ for the radial calculation.

```math
\begin{gathered}
w(r)=g(r)J_m(2\pi\rho r)\\ F_m(\rho)=2\pi(-\mathrm{i})^m\\ \times\int_0^{N/2}w(r)\,r\,dr.
\end{gathered}
```

```math
\begin{gathered}
v(\rho)=F_m(\rho)J_m(2\pi\rho r)\\ \tilde g(r)=2\pi\mathrm{i}^m\\ \times\int_0^{1/2}v(\rho)\,\rho\,d\rho.
\end{gathered}
```

At $\rho=|k|/N$ the output repeats the radial coefficient on both sides
of zero. To read the pattern along the negative horizontal axis, include
the angular factor at $\varphi=\pi$. A signed line through a two-lobed
image would cancel when the operation averages opposite samples.

For every positive order the forward and inverse values at the origin
are zero. The center **input** sample still sets the strength of the
innermost ring, from radius 0 to half a step. The angle assigned to the
single point at the center has no effect on an area integral. In a sampled image, the center pixel has finite weight. Its value can
affect the 2D FFT even after you match the units.

Orders 1 through 36 support up to 512 samples. The library integrates the
order-specific Bessel function numerically over each ring and reuses
those weights when the profile changes. Spatial area and inverse bin
spacing scale the same way as for order zero.
<!-- /shared -->

## How to check the implementation

For a disk of radius $R$, add the ring weights from 0 to $R$.
The contributions at adjacent boundaries cancel in pairs. This leaves
$R J_1(2\pi\rho R)/\rho$ for positive frequency. Dividing by the disk
area gives the normalized [besinc](besinc.md) profile at $2R\rho$.
The first zero is therefore near bin $1.21967N/(2R)$. For $N=64$ the two
predicted positions are about 8.67 and 4.59.

The [matrix reader](../src/matrices/transformMatrix.js) and
[full transform](../src/signals/transforms/hankel.js) share the ring
weights. The [implementation guide](../METHODS.md#hankel-transform)
explains the Bessel identities and numerical integration used at higher
orders. The example checks the real, order-zero forward coefficients.
It does not test the OpenCV multiplication or the inverse transform.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=hankel) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-28, for readability by GPT-6.1 Terra High on 2026-12-28, for illustrations by GPT-6.3 Astra Max on 2026-12-28, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:hankel). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-28.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
