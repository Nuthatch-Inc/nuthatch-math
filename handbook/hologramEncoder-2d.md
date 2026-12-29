# Hologram Encoder

<!-- Generated from Chirplet article metadata -->

## Summary

Encodes a 2D complex signal into a binary computer-generated hologram (CGH) using magnitude/phase quantization and 8×8 aperture cells.

```math
H_{d,w}\!\left[R_L(f)\right] \in \{0,1\}^{8M^{\prime}\times8N^{\prime}}
```

## Parameters

- **Error Diffusion** ($\text{diffuse}$) — Propagate quantization residuals to neighboring pixels
- **3-Pixel-Wide Apertures** ($\text{wide}$) — Widen each opening from one column to three. The wider openings transmit more light and change how the light is distributed among diffraction orders.
- **Max Output** ($L_{\max}$) — Cap the largest output side to 256, 512, or 1024 pixels

## Properties

- **Binary output**: Every output pixel is 0 or 1.
- **Dimension change**: $M \times N$ input produces an $8M \times 8N$ output unless capped by Max Output.
- **Phase levels**: 8 discrete phase values spanning $[{-\pi}, {+\pi})$.
- **Magnitude levels**: 9 discrete levels (0–8 lit rows per cell).
- **Input**: Encodes the supplied samples directly. Apply FFT first to encode a spectrum.

---

<!-- End generated reference -->

<!-- shared:example -->
## How can two apertures have the same height but different phases?

Encode a 2 × 2 array with top row $[1,0.5]$ and bottom row $[-1,0]$. Each input has an 8 × 8 cell. Use apertures one pixel wide and turn off error diffusion. Number the columns within a cell from 0 to 7.

| Input | Open pixels | Column |
| --- | --- | --- |
| 1 | 8 | 4 |
| 0.5 | 4 | 4 |
| -1 | 8 | 0 |

The values 1 and $-1$ have equal magnitudes and phases half a turn apart. Their apertures have the same height and differ by four columns. The value 0.5 retains the phase of 1, so its aperture stays in column 4 and opens only halfway. The fourth cell is dark and has no aperture to locate.
<!-- /shared -->

## Run the calculation

```js
import { operate2D } from '@nuthatch/math/operate2d'

const input = { rows: 2, cols: 2, real: [1, 0.5, -1, 0], zeroCentered: false, yAxisMode: 'image' }
const mask = operate2D({
  operation: 'hologramEncoder', input, params: { errorDiffusion: false, widerApertures: false }
})
console.table([0, 1, 2].map(cell => {
  const start = 8 * Math.floor(cell / 2) * mask.cols + 8 * (cell % 2)
  const cellPixels = Array.from({ length: 64 }, (_, j) =>
    mask.real[start + Math.floor(j / 8) * mask.cols + j % 8])
  return {
    Input: input.real[cell], 'Open pixels': cellPixels.filter(Boolean).length,
    Column: cellPixels.findIndex(Boolean) % 8
  }
}))
```

The [array operator](../src/operate2d.js) encodes the supplied complex samples directly. The [graphics implementation](../src/operations2d/unary/HologramEncoder2DOp.js) uses the same cell dimensions.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=hologramEncoder-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:hologramEncoder). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
