# Phase Detour Hologram

<!-- Generated from Chirplet article metadata -->

## Summary

Chirplet uses the real part of the input image to create a binary hologram. You can add random phase before Chirplet computes the Fourier transform. Each Fourier coefficient controls the size and position of an opening in a small grid of pixels.

```math
H_{d,w}\!\left[\mathcal{F}\!\left\{R_L(\operatorname{Re}(f))\, e^{\mathrm{i}\phi}\right\}\right]
```

## Parameters

- **Random Phase** ($\phi$) — Multiply the real input by a fresh random phase before FFT
- **Error Diffusion** ($\text{diffuse}$) — Propagate quantization residuals to neighboring pixels
- **3-Pixel-Wide Apertures** ($\text{wide}$) — Widen each opening from one column to three. The wider openings transmit more light and change how the light is distributed among diffraction orders.
- **Max Output** ($L_{\max}$) — Cap the largest output side to 256, 512, or 1024 pixels

## Properties

- **Binary output**: Every output pixel is 0 or 1.
- **Dimension change**: $M \times N$ input produces an $8M \times 8N$ output unless capped by Max Output.
- **Spatial-domain input**: Uses the real channel of the image and ignores the imaginary channel.
- **FFT built-in**: The forward FFT is performed automatically.
- **Random phase**: Redistributes Fourier energy; a real binary hologram still has conjugate diffraction orders.

---

<!-- End generated reference -->

<!-- shared:example -->
## What does a single bright point contribute to the hologram?

Take a 2 × 2 object with a single unit pixel at the upper left. Use corner indexing, zero object phase and an unscaled forward Fourier transform. Encode the resulting spectrum in cells eight pixels wide and eight pixels tall, with an aperture width of one pixel.

| Cell | Magnitude | Open pixels |
| --- | --- | --- |
| 0 | 1.000000 | 8 |
| 1 | 1.000000 | 8 |
| 2 | 1.000000 | 8 |
| 3 | 1.000000 | 8 |

At the origin every Fourier basis function equals 1, so all four coefficients have magnitude 1 and phase zero. Every aperture therefore has the maximum height. Encoding the original image directly would open only the first cell.
<!-- /shared -->

## Run the calculation

```js
import { computeFFT2D } from '@nuthatch/math'
import { operate2D } from '@nuthatch/math/operate2d'

const grid = { rows: 2, cols: 2, zeroCentered: false, yAxisMode: 'image' }
const { real, imag } = computeFFT2D({ ...grid, real: [1, 0, 0, 0], normalization: 'none' })
const mask = operate2D({
  operation: 'hologramEncoder', input: { ...grid, real, imag },
  params: { errorDiffusion: false, widerApertures: false }
})
console.table([0, 1, 2, 3].map(Cell => {
  const start = Math.floor(Cell / 2) * 8 * mask.cols + Cell % 2 * 8
  let count = 0
  for (let r = 0; r < 8; r++) {
    const row = start + r * mask.cols
    count += mask.real.slice(row, row + 8).filter(Boolean).length
  }
  return { Cell, Magnitude: Math.hypot(real[Cell], imag[Cell]), 'Open pixels': count }
}))
```

This reference combines the [array FFT](../src/engine.js) and the [hologram encoder](hologramEncoder-2d.md). It reproduces the zero-phase case of the [graphics operator](../src/operations2d/unary/PhaseDetourHologram2DOp.js) on a grid that needs no resizing.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=phaseDetour-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:phaseDetour). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
