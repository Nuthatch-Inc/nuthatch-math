# Magnitude of a complex signal

<!-- Generated from Chirplet article metadata -->

## Summary

Magnitude gives the distance of each complex sample or pixel from the origin in the complex plane. Operator 1D also offers squared and logarithmic outputs.

$$
|f[x]| = \sqrt{f_{\text{re}}^2[x] + f_{\text{im}}^2[x]}
$$

## Parameters

- **Squared** ($sq$) — Operator 1D only. Output the squared magnitude |f|².
- **Logarithm** ($log$) — Operator 1D only. Apply the natural logarithm (ln). Zero maps to −∞.

## Properties

- **Non-negative before logarithms**: $|f[x]| \geq 0$; its logarithm may be negative.
- **Real output**: Magnitude is always real, even for complex input.
- **Discards phase**: Cannot reconstruct original from magnitude alone.
- **Triangle inequality**: $|f + g| \leq |f| + |g|$.
- **Multiplicative**: $|f \cdot g| = |f| \cdot |g|$.

---

<!-- End generated reference -->

The magnitude of a complex amplitude measures its length. Distinct
waves can have equal magnitudes and different phases.

<!-- shared:definition -->
## Mathematical Definition

Write $f[x]=f_{\text{re}}[x]+\mathrm{i} f_{\text{im}}[x]$.
Use the Pythagorean theorem to find the length.

$$
|f[x]| = \sqrt{f_{\text{re}}^2[x] + f_{\text{im}}^2[x]}
$$

In polar form, if $f[x] = A[x] \cdot e^{\mathrm{i}\phi[x]}$ with $A[x]\geq0$, the length is the amplitude.

$$
|f[x]| = A[x]
$$

If you construct a 1D signal as $A[x]e^{\mathrm{i}\phi[x]}$ with a signed
amplitude, its magnitude is $|A[x]|$. For example, $-2e^0=-2$ has magnitude 2.
<!-- /shared -->

<!-- shared:example -->
## How much can the components change at fixed magnitude?

Start at $5$ and let the sample move through $3+4\mathrm{i}$,
$-4+3\mathrm{i}$ and $-5\mathrm{i}$. Compare each length with the distance
of zero from itself.

| Real | Imaginary | Magnitude |
| --- | --- | --- |
| 5 | 0 | 5 |
| 3 | 4 | 5 |
| -4 | 3 | 5 |
| 0 | -5 | 5 |
| 0 | 0 | 0 |

The middle pair of nonzero samples have squared lengths $9+16$ and
$16+9$. Both lie on the circle of radius 5. Only the last point lies
inside the circle.
<!-- /shared -->

## Run the calculation

```js
import { operate1D } from '@nuthatch/math/operate1d'

const input = { real: [5, 3, -4, 0, 0], imag: [0, 4, 3, -5, 0] }
const { real } = operate1D({ operation: 'magnitude', input })
console.table(Array.from(real, (value, n) => ({
  Real: input.real[n], Imaginary: input.imag[n], Magnitude: value
})))
```

<!-- shared:energy -->
## Relationship to Energy

For a signal normalized so that squared amplitude represents power,
the power at sample $n$ is

```math
|f[n]|^2 = f[n] \cdot f^*[n].
```

Summing over the samples gives the discrete energy

$$
E = \sum_n |f[n]|^2.
$$

To approximate the continuous energy $`\int |f(t)|^2\,dt`$ from uniformly
spaced time samples, multiply the sum by the sampling interval.
<!-- /shared -->

## Check the result

The four nonzero samples contribute 25 each to the energy, for a
total of 100. The example uses ordinary magnitude. With `logarithm: true`
the operation takes the natural logarithm and returns negative infinity
at zero.

See the [implementation](../src/signals/operations/unary/MagnitudeOp.js) and the
[operation guide](../OPERATIONS_1D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=magnitude) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-26, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness (1D operators, Magnitude)](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:magnitude). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-26.

[Documentation of code correctness (2D operators, Magnitude)](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:magnitude). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-29.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
