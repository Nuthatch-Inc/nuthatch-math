# Unwrap with Coherence

<!-- Generated from Chirplet article metadata -->

## Summary

Unwrap with Coherence uses a second image to describe the reliability of the phase measurements. This information helps the unwrapping algorithm decide where to add or subtract whole turns.

$$
\phi = \operatorname{UW}(\arg f,g)
$$

## Parameters

- **Field** ($f$) — The phase of this complex image supplies a direction at each pixel.
- **Coherence** ($g$) — Real correlation magnitude between zero and one on the same grid.
- **Unwrapping method** — Start with a spanning tree. Full optimization refines the turn choices using network flow.
- **Cost model** — Smooth favors gradual changes. Deformation and Topography use radar models.

---

<!-- End generated reference -->

<!-- shared:example -->
## Can the measured phase tell us which side of a loop is unreliable?

Consider four pixels in order around a square. Their complex values are $1,\mathrm{i},-1,-\mathrm{i}$. Give the first two pixels coherence 1 and the other two coherence 0.2. Compare the phase change across the top edge (pixels 1 to 2) with the change across the bottom edge (pixels 3 to 4), following the loop in the same direction.

| First pixel | Second pixel | Coherence at both ends | Change in turns |
| --- | --- | --- | --- |
| 1 | 2 | 1 | 0.250000 |
| 3 | 4 | 0.2 | 0.250000 |

The two edges have identical phase changes. The coherence image supplies additional evidence that the second measurement is less reliable. The four shortest changes around this loop add to a whole turn, so an unwrapped surface must disagree with at least one change. The coherence values alone do not specify which edge the solver will choose.
<!-- /shared -->

## Run the calculation

```js
import { toPolar } from '@nuthatch/math/complex'

const { phase } = toPolar({ real: [1, 0, -1, 0], imag: [0, 1, 0, -1] })
const coherence = [1, 1, 0.2, 0.2]
console.table([0, 2].map(i => {
  const delta = phase[i + 1] - phase[i]
  return {
    'First pixel': i + 1, 'Second pixel': i + 2,
    'Coherence at both ends': coherence[i],
    'Change in turns': Math.atan2(Math.sin(delta), Math.cos(delta)) / (2 * Math.PI)
  }
}))
```

This calculation uses [polar coordinates](../src/complex.js) to compare the measurements supplied to the solver. The [phase residue example](phase-unwrap-2d.md) checks the full loop. Chirplet runs SNAPHU separately to estimate an unwrapped surface. This example does not run that solver.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=unwrap-coherence-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-26, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:binary:unwrap-coherence). Definition last checked by GPT-6.3 Astra Max on 2026-12-25. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
