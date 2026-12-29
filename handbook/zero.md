# Zero

<!-- Generated from Chirplet article metadata -->

## Summary

Every sample has the value zero, so the graph is a horizontal line at zero. Adding this function to a signal leaves every sample of that signal unchanged. This is why zero is called the additive identity.

$$
0[x]
$$

## Properties

- Even and odd (0 is both)
- Support: none (function is zero everywhere)
- Area: $0$
- Additive identity: $f[x] + 0[x] = f[x]$
- Multiplicative annihilation: $f[x] \times 0[x] = 0[x]$
- Invariant to translations and scalings

---

<!-- End generated reference -->

<!-- shared:example -->
## How does a zero signal affect a sum and a product?

Take the three samples of a line of slope 2 through the origin.
Generate a zero signal on the same grid. Add the two signals, then
multiply the original line by the zero signal point by point.

| Position | Line | Sum | Product |
| --- | --- | --- | --- |
| -1 | -2 | -2 | 0 |
| 0 | 0 | 0 | 0 |
| 1 | 2 | 2 | 0 |

The sum leaves both the positive and negative samples unchanged.
In the product every sample vanishes. At the origin both results
are zero because the line already crosses zero there. Looking at
that one sample alone would hide the difference.
<!-- /shared -->

## Calculate the samples

The centered three-sample grid has positions $-1$, 0 and 1. Zero needs no shape parameters.

```js
import { generate1D, compose1D } from '@nuthatch/math/generate1d'

const line = generate1D({
  type: 'line', dimension: 3, params: { amplitude: 2, center: 0, width: 1 }
})
const zero = generate1D({ type: 'zero', dimension: 3 })
const sum = compose1D({ expression: [line, '+', zero] })
const product = compose1D({ expression: [line, '*', zero] })
console.table([0, 1, 2].map(i => ({
  Position: i - 1, Line: line.real[i], Sum: sum.real[i], Product: product.real[i]
})))
```

<!-- shared:definition -->
## Standard Form

$$
0[x] = 0
$$

The null constant is identically zero for all $x$. Translations and nonzero
coordinate scalings leave it unchanged.

## Key Properties

The zero function is unique in being **both even and odd** simultaneously—it satisfies $0[-x] = 0[x]$ (even symmetry) and $0[-x] = -0[x]$ (odd symmetry). It has no support in the technical sense since there's no region where the function takes nonzero values, and its area is trivially zero.

Like the unit constant, the zero function is **invariant under translation and scaling**: $0\left[\frac{x - x_0}{b_0}\right] = 0[x]$ for any $x_0$ and $b_0 \ne 0$.

Algebraically, zero serves as the **additive identity** ($f[x] + 0[x] = f[x]$) and causes **multiplicative annihilation** ($f[x] \times 0[x] = 0[x]$).
<!-- /shared -->

<!-- shared:fourier -->
## Fourier Transform

The Fourier transform of zero is zero:

```math
\mathcal{F}\{0[x]\} = 0[\xi]
```

Since the function has no energy anywhere in the spatial domain, its spectrum contains no energy at any frequency. This is the trivial base case of the Fourier transform.
<!-- /shared -->

## How to check the calculation

The [zero generator](../src/signals/generators/kernels.js) writes zero at every position.
The [expression calculation](../src/signals/compose.js) combines
corresponding samples. Substitute a constant of 1 for the zero signal
to check the roles of addition and multiplication. The sum rises by
1 and the product now reproduces the line. These identities assume
finite input values on matching grids.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=zero) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:zero). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
