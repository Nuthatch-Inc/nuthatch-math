# Free-Space Propagation

<!-- Generated from Chirplet article metadata -->

## Summary

Propagates a complex optical field between parallel planes by scalar diffraction: angular spectrum, Fresnel, or Fraunhofer.

```math
U(x,y,z) = \mathcal{P}_{z,\mathrm{method}}[U_0](x,y)
```

## Parameters

- **Method** ($\text{method}$) — angular-spectrum (non-paraxial propagating waves), fresnel (paraxial near/mid field), or fraunhofer (far field).
- **Wavelength (m)** ($\lambda$) — Optical wavelength in meters; sets the diffraction scale.
- **Distance (m)** ($z$) — Propagation distance in meters along the optical axis (may be negative; Fraunhofer requires nonzero distance and changes coordinate orientation).
- **Pixel Pitch (m)** ($\Delta x$) — Square-pixel sampling interval in metres for an uncalibrated input. Calibrated inputs supply their own X/Y spacing and origin automatically.

## Properties

- **Angular spectrum**: exact scalar kernel $H_{AS} = e^{\mathrm{i} 2\pi z \sqrt{1/\lambda^2 - f_x^2 - f_y^2}}$; evanescent components ($f_x^2 + f_y^2 \gt 1/\lambda^2$) are set to zero.
- **Fresnel**: paraxial kernel $H = e^{\mathrm{i} kz} e^{-\mathrm{i}\pi\lambda z (f_x^2 + f_y^2)}$.
- **Fraunhofer**: the far field is the scaled Fourier transform of the input aperture.
- **Energy conserving**: angular-spectrum and Fresnel propagation are unitary apart from the evanescent cutoff.
- **Reversible on propagating components**: Fresnel and angular-spectrum propagation can be reversed on retained frequencies; discarded evanescent components cannot be recovered.

---

<!-- End generated reference -->

<!-- shared:example -->
## How far does a tilted plane wave advance in phase?

Propagate a plane wave along the optical axis through a distance of one wavelength. Let $s=\lambda f_x$ and take the vertical spatial frequency to be zero. For a propagating wave, the phase advance is $2\pi\sqrt{1-s^2}$. Compare the real and imaginary parts of the angular spectrum transfer factor.

| s | Real | Imaginary |
| --- | --- | --- |
| 0 | 1.000000 | 0.000000 |
| 0.6 | 0.309017 | -0.951057 |
| 0.8 | -0.809017 | -0.587785 |

The on-axis component advances by a full turn. At $s=0.6$ the advance is 0.8 turns. At $s=0.8$ it is 0.6 turns. In all three cases the factor has magnitude 1, so propagation changes the phase and preserves the amplitude of each component.
<!-- /shared -->

## Run the calculation

```js
import { angularSpectrumTransfer } from '@nuthatch/math/imaging'

const wavelength = 1e-6
console.table([0, 0.6, 0.8].map(s => {
  const { re, im } = angularSpectrumTransfer(s / wavelength, 0, { wavelength, distance: wavelength })
  return { s, Real: re, Imaginary: im }
}))
```

See the [angular spectrum transfer function](../src/signals/optics2d/propagation.js) for the calculation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=propagate-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:propagate-2d). Equations last checked by GPT-6.3 Astra Max on 2026-12-27. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
