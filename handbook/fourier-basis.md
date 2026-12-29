# 2D Complex Sinusoid (Fourier Basis)

<!-- Generated from Chirplet article metadata -->

## Summary

A 2D complex sinusoid represents a plane wave at a single spatial frequency. Its real and imaginary parts form parallel stripes a quarter of a cycle apart. Wavelength sets the spacing between stripes, and rotation sets their orientation.

```math
f(x,y) = A_0 \exp\!\left[\frac{2\pi \mathrm{i} \, u}{\lambda} + \mathrm{i}\phi_0\right]
```

## Parameters

- **Amplitude** ($A_0$) — Signed amplitude; magnitude is its absolute value. A negative value adds a phase of π.
- **Wavelength** ($\lambda$) — Wavelength in pixels (spatial frequency ρ = 1/λ)
- **Rotation** ($\theta$) — Direction of increasing phase, measured in radians from the positive X axis
- **Phase** ($\phi_0$) — Initial phase offset (radians)
- **Center X** ($x_0$) — X-coordinate of the phase origin
- **Center Y** ($y_0$) — Y-coordinate of the phase origin

## Properties

- Constant magnitude: $|f(x,y)| = |A_0|$ everywhere
- Phase varies linearly along direction $\theta$
- A nonzero continuous plane wave has one spectral impulse. A grid-aligned wave puts all its sampled energy in one DFT bin.
- Lines of constant phase (wavefronts) are perpendicular to direction $\theta$

---

<!-- End generated reference -->

<!-- shared:example -->
## Which way does the phase of a diagonal wave advance?

Choose a wavelength of $4\sqrt{2}$ pixels and turn the wave by
$\pi/4$ radians. Give it unit amplitude and zero phase at the origin.
Each step right or up adds $1/8$ cycle.

| x | y | Real | Imaginary |
| --- | --- | --- | --- |
| 0 | 0 | 1.000000 | 0.000000 |
| 1 | 0 | 0.707107 | 0.707107 |
| 0 | 1 | 0.707107 | 0.707107 |
| 1 | -1 | 1.000000 | 0.000000 |
| 1 | 1 | 0.000000 | 1.000000 |

The projection onto the wave direction is $(x+y)/\sqrt{2}$.
Divide by the wavelength to get $(x+y)/8$ cycles. The two samples
with $x+y=1$ have the same complex value. From $(0,0)$, move one pixel
right and one pixel down to $(1,-1)$. The phase there is again zero.
Moving right and down by equal amounts keeps $x+y$ constant.
That is why the stripes run in this direction.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real, imag } = generate2D({
  type: 'fourier-basis', rows: 16, cols: 16,
  params: { width: 4 * Math.SQRT2, rotation: Math.PI / 4 }
})
const points = [[0, 0], [1, 0], [0, 1], [1, -1], [1, 1]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Real: real[i], Imaginary: imag[i] }
}))
```

<!-- shared:definition -->
## Definition

The **2D complex sinusoid** (Fourier basis function) is a plane wave with wavelength $\lambda$. Its phase increases in direction $\theta$.

```math
f(x,y) = A_0 \exp\!\left[\frac{2\pi \mathrm{i} \, u}{\lambda} + \mathrm{i}\phi_0\right]
```

where $u$ is the projected coordinate along the wave direction.

$$
u = (x - x_0)\cos\theta + (y - y_0)\sin\theta
$$

The spatial frequency is $\rho = 1/\lambda$ (cycles per pixel), with Cartesian components

$$
\xi_0 = \frac{\cos\theta}{\lambda}, \quad \eta_0 = \frac{\sin\theta}{\lambda}
$$

## Real and Imaginary Parts

Euler’s formula gives

```math
\Re\{f\} = A_0 \cos(2\pi u / \lambda + \phi_0)
```

```math
\Im\{f\} = A_0 \sin(2\pi u / \lambda + \phi_0)
```

The real part shows cosine stripes and the imaginary part shows sine stripes, both perpendicular to direction $\theta$.

At zero rotation, the signal varies along X, so its stripes are vertical. At
$\theta=\pi/2$ it varies along Y, giving horizontal stripes. The selected Y-axis
direction determines how that rotation appears on screen. The complex magnitude
is $|A_0|$, including negative amplitudes.
<!-- /shared -->

<!-- shared:spectrum -->
## Phase Gradient

For $A_0\ne0$, the unwrapped phase is $\Phi(x,y) = 2\pi u/\lambda + \phi_0$,
with an additional $\pi$ for negative amplitude. Its gradient is constant.

$$
\nabla\Phi = \frac{2\pi}{\lambda}(\cos\theta, \sin\theta)
$$

Lines of constant phase are perpendicular to the wave direction. Successive crests along that direction lie $\lambda$ pixels apart.

## Fourier Transform

For the **continuous plane wave on the whole plane**, there is one spectral
impulse at $(\xi_0,\eta_0)$. Moving the spatial origin changes its complex weight.

```math
\mathcal{F}\{f\}(\xi, \eta) = A_0 \, e^{\mathrm{i}[\phi_0-2\pi(\xi_0x_0+\eta_0y_0)]}
\,\delta(\xi-\xi_0)\delta(\eta-\eta_0).
```

Compare to a real cosine, which has **two** symmetric spikes at $\pm(\xi_0, \eta_0)$.

Now consider the discrete Fourier transform (DFT) of a **finite sampled image**. When both frequencies
lie exactly on its DFT grid, $\xi_0=k/N_x$ and $\eta_0=l/N_y$ for integer $k,l$,
all the energy falls in a single bin. With the unnormalized forward transform its complex value is
$N_xN_y$ times the value at the sample-index origin. Dividing by $N_xN_y$ or
$\sqrt{N_xN_y}$ applies the selected normalization. Centered indexing changes
the coordinate origin and peak location accordingly.

If either frequency falls between bins, the finite window spreads the energy
across bins (*spectral leakage*).

Sampling can also make different waves look identical (*aliasing*). For example, a wave at 1.25 cycles per pixel advances one whole cycle more between samples than a wave at 0.25 cycles per pixel. If they agree at the origin and vary only along X, they agree at every integer pixel.
In two dimensions this happens when the waves agree at the grid origin and each frequency component differs by an integer number of cycles per pixel. Aliasing can occur even on an infinite sampling grid.
<!-- /shared -->

<!-- shared:orthogonality -->
## Orthogonality

Continuous plane waves obey the following **distributional** orthogonality
identity over the whole plane. The integral is understood in the sense of distributions.

```math
\iint e^{+2\pi \mathrm{i}(\xi_1 x + \eta_1 y)} \cdot e^{-2\pi \mathrm{i}(\xi_2 x + \eta_2 y)} \, dx\,dy = \delta(\xi_1 - \xi_2, \eta_1 - \eta_2)
```

This property is the foundation of 2D Fourier analysis.

On a finite $N_x\times N_y$ grid, the discrete Fourier basis vectors have integer
frequency indices and the value 1 at the origin. Their inner product is zero for distinct indices modulo the
grid dimensions, and $N_xN_y$ for equal indices. If two unit-amplitude waves have the same frequency but different phases at the origin, the inner product has magnitude $N_xN_y$ and carries their phase difference. Arbitrary
off-grid frequencies are not generally orthogonal on that finite window.
<!-- /shared -->

See the [2D Complex Sinusoid (Fourier Basis) implementation](../src/signals/generators2d/waves.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=fourier-basis) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-29, for readability by GPT-6.3 Astra Max on 2026-12-29, for illustrations by GPT-6.3 Astra Max on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-29.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:fourier-basis). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-29. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-29.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
