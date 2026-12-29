# Phase Unwrap (2D)

<!-- Generated from Chirplet article metadata -->

## Summary

A phase plot can jump from just above −π to just below π even when the underlying wave changes smoothly. Unwrapping estimates how many whole turns to add or subtract so that you can follow those changes across the image.

```math
\phi(x, y) = \psi(x, y) + 2\pi\, k(x, y), \qquad \psi = \mathrm{wrap}(\phi) \in [-\pi, \pi]
```

## Parameters

- **Unwrap Phase** ($\text{unwrap}$) — Leave Unwrap Phase off to read angles between −π and π. Turn it on to estimate a continuous phase. For a single row or column, Chirplet uses the one-dimensional Itoh method.
- **Unwrapping method** — For images with at least two rows and two columns, Quick unwrap uses SNAPHU to estimate where to add or subtract whole turns. Full optimization starts with that estimate and looks for corrections that fit the selected cost model better. A new operation starts with Quick unwrap. When you save an operation, Chirplet saves the method you selected for it.
- **Cost model** — In the Phase operation, choose Smooth, Deformation or Topography. Plots and histograms use Smooth.

## Properties

- **Wrapped input**: phase jumps by $2\pi$ wherever a continuous phase crosses an odd multiple of $\pi$.
- **Residues make 2D hard**: a 2×2 loop whose wrapped differences sum to a non-zero multiple of $2\pi$ is a residue, so naive path-following becomes path-dependent.
- When the image has residues, SNAPHU uses its approximate minimum spanning tree algorithm to find an initial set of corrections. If there are no residues, it can skip building the tree.
- **Additive ambiguity**: an unwrapped solution retains a global integer multiple of $2\pi$ ambiguity; difficult data can also admit different spatial solutions.

---

<!-- End generated reference -->

<!-- shared:example -->
## When do four neighboring phase differences disagree?

Walk around a square of four pixels and return to the first one. In order along the path, the complex values are $1,\mathrm{i},-1,-\mathrm{i}$. For each step take the shortest signed phase change. The table measures angles in turns, where one full turn is $2\pi$ radians.

| Step | Change in turns | Running sum |
| --- | --- | --- |
| 1 | 0.250000 | 0.250000 |
| 2 | 0.250000 | 0.500000 |
| 3 | 0.250000 | 0.750000 |
| 4 | 0.250000 | 1.000000 |

The shortest changes sum to one turn. Differences of any single-valued unwrapped phase would have to sum to zero on a closed path. At least one edge must therefore use a different change. The nonzero sum is called a phase residue.

### Can you count the turns between two Fourier peaks?

In this $240 \times 240$ image of a grating, $x$ and $y$ are the horizontal and vertical pixel coordinates measured from the center.

$$
f(x,y) = \cos(2\pi(12x+5y)/240 + \pi/6)
$$

The grating completes 12 cycles horizontally and 5 vertically. Its discrete Fourier transform has just two bright peaks. At frequency index $(-12,-5)$, the Fourier coefficient has wrapped phase $-\pi/6$. At frequency index $(12,5)$, the coefficient has wrapped phase $+\pi/6$.

Starting at $-\pi/6$, advance $1/6$ turn to reach $+\pi/6$. If an unwrapping algorithm adds three more turns or six, you still end at the same angle on the circle. Every other Fourier coefficient is exactly zero, so its phase is undefined. There is no path of measured phases between the peaks to tell you how many turns to add.

Roundoff can leave tiny nonzero coefficients in the dark region. Their angles alone can produce thousands of residues. To see why, multiply the four complex values from the square above by $10^{-8}$. Their angles stay the same, so the loop still adds up to one turn. For this grating, use the magnitudes to locate the peaks and compare their wrapped phases.
<!-- /shared -->

## Run the calculation

```js
import { toPolar } from '@nuthatch/math/complex'

const { phase } = toPolar({ real: [1, 0, -1, 0], imag: [0, 1, 0, -1] })
let sum = 0
console.table(Array.from(phase, (start, i) => {
  const delta = phase[(i + 1) % phase.length] - start
  const turns = Math.atan2(Math.sin(delta), Math.cos(delta)) / (2 * Math.PI)
  sum += turns
  return { Step: i + 1, 'Change in turns': turns, 'Running sum': sum }
}))
```

The [complex coordinates routine](../src/complex.js) supplies the measured phases. This example detects an inconsistency around a loop. Choosing how to resolve it is a separate calculation. Chirplet uses SNAPHU for two-dimensional unwrapping. The standalone library does not include SNAPHU.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=phase-unwrap-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-29, for readability by GPT-6.3 Astra Max on 2026-12-29, for editing by GPT-6.3 Astra Max on 2026-12-29.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#handbook:phase-unwrap-2d). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-29.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
