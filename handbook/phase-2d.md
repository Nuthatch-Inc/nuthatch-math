# 2D Phase

<!-- Generated from Chirplet article metadata -->

## Summary

Measures the angle of each complex pixel. Differences between angles can reveal spatial structure.

```math
\phi[m,n] = \arg(f[m,n]) = \text{atan2}(f_{\text{im}}[m,n],\, f_{\text{re}}[m,n])
```

## Parameters

- **Unwrap Phase** — Estimate how many whole turns to add to or subtract from each phase value. Chirplet uses SNAPHU for images with at least two rows and two columns. For a single row or column it uses the one-dimensional Itoh method. Noise and rapid changes in phase can make the result ambiguous.
- **Unwrapping method** — For images with at least two rows and two columns, Quick unwrap gives an initial estimate. Full optimization then looks for corrections that fit the selected cost model better. Each new Phase operation starts with Quick unwrap. A saved operation keeps the method you selected.
- **Cost model** — When unwrapping, compare Smooth, Deformation and Topography. This model is saved with the operation.

## Properties

- **Wrapped range**: Output values lie in $[-\pi, \pi]$ radians; unwrapped values may extend beyond this interval.
- **Cyclic**: Phases differing by $2\pi$ describe the same direction.
- **Real output**: Phase is always real-valued.
- **Undefined at zero**: $\arg(0)$ is undefined; conventionally set to 0.
- **Additive for nonzero products**: $\arg(f \cdot g) = \arg(f) + \arg(g)$ modulo $2\pi$.

---

<!-- End generated reference -->

<!-- shared:principle -->
## Mathematical Definition

For a complex signal $f[m,n] = f_{\text{re}}[m,n] + \mathrm{i} \cdot f_{\text{im}}[m,n]$:

```math
\phi[m,n] = \arg(f[m,n]) = \text{atan2}(f_{\text{im}}[m,n],\, f_{\text{re}}[m,n])
```

The `atan2` function correctly handles all four quadrants, returning angles in $[-\pi, \pi]$. Both endpoints describe the negative real axis. At zero magnitude, phase is mathematically undefined. The app uses zero for its wrapped phase.
<!-- /shared -->

<!-- shared:example -->
## Can the ratio of the imaginary and real parts determine phase?

Use four complex pixels, one in each quadrant of the complex plane. Print the wrapped phase in radians. Each component has absolute value 1, so the ratio of the components can only be 1 or $-1$.

| Real | Imaginary | Radians |
| --- | --- | --- |
| 1 | 1 | 0.785398 |
| -1 | 1 | 2.356194 |
| -1 | -1 | -2.356194 |
| 1 | -1 | -0.785398 |

The pixels $1+\mathrm{i}$ and $-1-\mathrm{i}$ both have ratio 1, yet their phases differ by $\pi$. Keeping the signs of the two components separately lets the two-argument arctangent distinguish all four pixels.
<!-- /shared -->

## Run the calculation

```js
import { operate2D } from '@nuthatch/math/operate2d'

const input = { rows: 2, cols: 2, real: [1, -1, -1, 1], imag: [1, 1, -1, -1] }
const phase = operate2D({ operation: 'phase', input, params: { unwrap: false } })
console.table(input.real.map((Real, i) => ({
  Real, Imaginary: input.imag[i], Radians: phase.real[i]
})))
```

The [phase operator](../src/operations2d/unary/Phase2DOp.js) distinguishes wrapped phase from the separate problem of recovering an unwrapped phase surface.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=phase-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:phase). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
