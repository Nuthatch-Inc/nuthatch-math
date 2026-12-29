# Phase of a complex signal

<!-- Generated from Chirplet article metadata -->

## Summary

Phase gives the angle of each complex sample in radians. Unwrapping can remove jumps of a full turn between neighboring samples.

$$
\phi[x] = \arg(f[x])
$$

## Parameters

- **Unwrap Phase** ($unwrap$) — Unwrap phase to remove 2π discontinuities

## Properties

- **Wrapped range**: The app returns phase in $[-\pi, \pi]$ radians; unwrapped values may extend beyond this interval.
- **Cyclic**: Phases differing by $2\pi$ describe the same direction.
- **Real output**: Phase is always real.
- **Zero magnitude**: Chirplet uses zero for the wrapped angle at the origin, where phase is mathematically undefined.
- **Additive for nonzero products**: $\arg(f \cdot g) = \arg(f) + \arg(g)$ modulo $2\pi$.

---

<!-- End generated reference -->

The phase is the angle of a nonzero sample measured counterclockwise
from the positive real axis. Two angles separated by a whole turn point
in the same direction.

<!-- shared:definition -->
## Mathematical Definition

At position $x$, write $f[x]=a+\mathrm{i} b$. The imaginary part $b$
comes first in the angle calculation.

$$
\phi[x] = \operatorname{atan2}(b,a)
$$

The `atan2` function correctly handles all quadrants, returning angles in $[-\pi, \pi]$. The endpoints describe the same direction along the negative real axis. At zero magnitude, phase is mathematically undefined. The operation returns zero for its wrapped phase.
<!-- /shared -->

<!-- shared:example -->
## Why can a small turn produce a large jump?

Move from $-1+\mathrm{i}$ to $-1-\mathrm{i}$ by a quarter turn
counterclockwise. Continue to $1-\mathrm{i}$. The two columns report
angles in radians. The wrapped angle stays between $-\pi$ and $\pi$.
Unwrapping adds whole turns to follow the shorter turn at each step.

| Sample | Wrapped | Unwrapped |
| --- | --- | --- |
| 0 | 2.35619 | 2.35619 |
| 1 | -2.35619 | 3.92699 |
| 2 | -0.78540 | 5.49779 |

The first wrapped change is $-3\pi/2$. Adding $2\pi$ converts it
to $+\pi/2$. The unwrapped angles therefore progress from $3\pi/4$
to $5\pi/4$ and then to $7\pi/4$.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [-1, -1, 1], imag: [1, -1, -1] }
const phase = unwrap => operate1D({ operation: 'phase', input, params: { unwrap } }).real
const wrapped = phase(false)
const unwrapped = phase(true)
console.table(Array.from(wrapped, (angle, n) => ({
  Sample: n, Wrapped: angle, Unwrapped: unwrapped[n]
})))
```

<!-- shared:spectrum -->
## Phase Spectrum

Write the Fourier transform of $f$ as $F$. Its phase can reveal timing
relationships.

$$
\phi[\xi] = \arg(F[\xi])
$$

For real signals, Fourier phase is **antisymmetric modulo $2\pi$**. In symbols, $\phi[\xi] = -\phi[-\xi]$ wherever the transform is nonzero.
<!-- /shared -->

## Check the result

The cosine and sine of either angle reproduce the sample’s real and
imaginary parts divided by $\sqrt{2}$. Unwrapping assumes the turn between
adjacent samples is small. These samples alone cannot tell you whether
the signal made additional complete turns.

See the [implementation](../src/signals/operations/unary/PhaseOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=phase) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:phase). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
