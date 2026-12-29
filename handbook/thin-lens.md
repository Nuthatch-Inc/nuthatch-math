# Thin Lens

<!-- Generated from Chirplet article metadata -->

## Summary

An ideal thin lens changes the phase of an optical field without changing its magnitude. In the paraxial approximation, the phase shift varies with the square of the distance from the lens center.

```math
t_{\text{lens}}(x, y) = \exp\!\left[-\mathrm{i}\,\frac{\pi(\Delta x)^2}{\lambda f}\left((x - x_0)^2 + (y - y_0)^2\right)\right]
```

## Parameters

- **Focal Length** ($f$) — Finite nonzero focal length in metres. Positive converges, negative diverges.
- **Wavelength** ($\lambda$) — Positive finite illumination wavelength in metres.
- **Pixel Pitch** ($\Delta x$) — Positive finite metres per coordinate unit (pixel), equal on both axes.
- **Center X** ($x_0$) — Horizontal optical-axis position in the plot's pixel coordinates.
- **Center Y** ($y_0$) — Vertical optical-axis position in the plot's pixel coordinates.

---

<!-- End generated reference -->

<!-- shared:example -->
## Which samples acquire a quarter turn of phase?

Take a converging lens with focal length 3.2 mm and illuminate it
with a uniform unit field at wavelength 500 nm. Use 10 μm pixels.
With the optical axis at the origin, the lens contributes a phase
of $-\pi(x^2+y^2)/16$ radians.

| x | y | Real | Imaginary |
| --- | --- | --- | --- |
| 0 | 0 | 1.000000 | 0.000000 |
| 2 | 0 | 0.707107 | -0.707107 |
| 2 | 2 | 0.000000 | -1.000000 |
| 4 | 0 | -1.000000 | 0.000000 |

At $(2,2)$ the squared radius is 8, so the phase is $-\pi/2$
and the field equals $-\mathrm{i}$. At $(4,0)$ the squared radius is
16, giving a half turn. The magnitude stays at 1. A finite pupil
would require an additional aperture mask, and a focal spot requires
propagation beyond the lens.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real, imag } = generate2D({
  type: 'thin-lens', rows: 16, cols: 16,
  params: { focalLength: 0.0032, wavelength: 5e-7, pixelPitch: 1e-5 }
})
const points = [[0, 0], [2, 0], [2, 2], [4, 0]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Real: real[i], Imaginary: imag[i] }
}))
```

<!-- shared:definition -->
## Formula

```math
t_{\text{lens}}(x, y) = \exp\!\left[-\mathrm{i}\,\frac{\pi}{\lambda f}\,r_{\mathrm{phys}}^2\right], \qquad r_{\mathrm{phys}}^2 = (\Delta x)^2\left[(x - x_0)^2 + (y - y_0)^2\right]
```

Here $x,y,x_0,y_0$ are pixel coordinates. The pitch $\Delta x$ converts them to metres. Wavelength $\lambda$ and focal length $f$ are also in metres, making the exponent dimensionless. At the optical axis, the mask is exactly one. Its amplitude is unity everywhere, so multiplication changes phase without changing the incident intensity at the lens plane.

## Key Properties

- **Quadratic phase.** The phase is proportional to squared radius. On a normalized circular pupil it corresponds to Zernike defocus plus a constant phase (piston). The mask is the complex exponential of this phase multiplied by $\mathrm{i}$.
- **Sign convention.** With time dependence $e^{-\mathrm{i}\omega t}$, $f \gt 0$ converges (phase decreases outward) and $f \lt 0$ diverges. Changing the sign of $f$ conjugates the mask. The forward carrier has phase factor $e^{\mathrm{i} kz}$.
<!-- /shared -->

<!-- shared:reference -->
## Further Reading

Konijnenberg, Adam, and Urbach, [Fourier Optics](https://phys.libretexts.org/Bookshelves/Optics/BSc_Optics_%28Konijnenberg_Adam_and_Urbach%29/06%3A_Scalar_diffraction_optics/6.09%3A_Fourier_Optics), derives the lens transmission function and its relationship to the focal-plane Fourier transform.
<!-- /shared -->

See the [Thin Lens implementation](../src/signals/generators2d/optics/opticsGenerators.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=thin-lens) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:thin-lens). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
