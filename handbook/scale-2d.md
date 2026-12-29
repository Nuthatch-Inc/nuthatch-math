# Scale

<!-- Generated from Chirplet article metadata -->

## Summary

In Operator 2D, Scale multiplies the real and imaginary parts of every pixel by the same real number.

$$
g(x,y) = c \cdot f(x,y)
$$

## Parameters

- **Scale factor** ($c$) — Real gain applied to both real and imaginary channels.

## Properties

- Applied to both real and imaginary channels
- A negative factor reverses the signs of both parts of each pixel.
- c = 0 produces a zero signal
- c = 1 is the identity (no change)

---

<!-- End generated reference -->

<!-- shared:example -->
## What does a negative multiplier do to a complex sample?

Start with $3+4\mathrm{i}$ at one pixel. Multiply the field by a
real constant $c$. Compare the two components and the squared
magnitude, which is this pixel’s contribution to the sampled energy.

| Factor | Real | Imaginary | Energy |
| --- | --- | --- | --- |
| 1 | 3 | 4 | 25 |
| 0.500000 | 1.500000 | 2.000000 | 6.250000 |
| 2 | 6 | 8 | 100 |
| -2 | -6 | -8 | 100 |
| 0 | 0 | 0 | 0 |

The initial squared magnitude is $3^2+4^2=25$. Scaling both
components by $c$ multiplies their squared sum by $c^2$. The factors
$2$ and $-2$ give the same energy but opposite complex values, so
the phases differ by $\pi$ radians. Setting $c=0$ removes the
sample and leaves its phase undefined.
<!-- /shared -->

## Run the example

This evaluates the double-precision array operation. Every sample of a
larger field uses the same factor independently.

```js
import { operate2D } from '@nuthatch/math/operate2d'

const input = { rows: 1, cols: 1, real: [3], imag: [4] }
console.table([1, 0.5, 2, -2, 0].map(Factor => {
  const { real, imag } = operate2D({ operation: 'scale', input, params: { c: Factor } })
  const Real = real[0]
  const Imaginary = imag[0]
  return { Factor, Real, Imaginary, Energy: Real ** 2 + Imaginary ** 2 }
}))
```

<!-- shared:definition -->
## Mathematical Definition

Scalar multiplication scales every sample in the signal by a real constant $c$.

$$
g(x,y) = c \cdot f_{\text{re}}(x,y) + \mathrm{i} \cdot c \cdot f_{\text{im}}(x,y)
$$

Both the real and imaginary channels are multiplied by the same factor.

## Choose a scale factor

| Scale factor $c$ | Effect on a finite pixel value |
| --- | --- |
| $1$ | The value stays the same. |
| $-1$ | Both parts change sign. |
| $0$ | The pixel becomes zero. |
| $c \gt 1$ | The magnitude of a nonzero value increases. |
| $0 \lt c \lt 1$ | The magnitude of a nonzero value decreases. |

## Implementation Notes

The graphics processor stores each part of the result in single
precision. Values outside that range can overflow or round to zero.
A factor of 1 preserves even a very small component if the input
still contains it. A calculation that already holds an array of
samples can apply the same factor in double precision.
<!-- /shared -->

See the [Scale implementation](../src/operations2d/unary/Scale2DOp.js) and the [2D operation guide](../OPERATIONS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=scale-2d) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation2d:unary:scale). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-26.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
