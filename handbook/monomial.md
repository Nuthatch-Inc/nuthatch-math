# Monomial

<!-- Generated from Chirplet article metadata -->

## Summary

Power function $x^n$ with adjustable integer exponent. Creates parabolas ($n=2$), cubics ($n=3$), and higher-order polynomials centered at $x_0$.

$$
A_0 \cdot \left(\frac{x - x_0}{b}\right)^n
$$

## Parameters

- **Amplitude** ($A_0$) — Vertical scaling factor. Multiplies the entire function.
- **Center** ($x_0$) — Horizontal shift. Positive powers vanish at this point; exponent zero gives a constant.
- **Scale** ($b$) — Positive horizontal scale. At $x_0+b$ the value is $A_0$; at $x_0-b$ it is $(-1)^nA_0$.
- **Exponent** ($n$) — Integer from 0 to 20. Even powers are even about the center; odd powers are odd about it.

## Properties

- A nonzero amplitude gives infinite support
- Nonzero amplitude and positive even $n$: extremum at $x_0$; its type depends on the amplitude sign
- Odd $n$: odd symmetry; powers 3 and above with nonzero amplitude have an inflection at $x_0$
- $n=1$: linear (same as Line function)
- $n=2$: parabola (quadratic)
- $n=0$: constant function

---

<!-- End generated reference -->

<!-- shared:example -->
## Why does the left side of a cubic have the opposite sign?

Compare a square and a cube with amplitude 1, center 0 and scale
2. Each power acts on $x/2$. A position two samples from the center
has a scaled coordinate of either $-1$ or 1.

| Position | Square | Cube |
| --- | --- | --- |
| -4 | 4.000 | -8.000 |
| -2 | 1.000 | -1.000 |
| -1 | 0.250 | -0.125 |
| 0 | 0.000 | 0.000 |
| 1 | 0.250 | 0.125 |
| 2 | 1.000 | 1.000 |
| 4 | 4.000 | 8.000 |

At $x=-1$ the square is $(-1/2)^2=1/4$. Multiplying once more
by $-1/2$ gives the cube, $-1/8$. At $x=1$ both powers are positive.
In either direction the cube grows faster in magnitude once the
distance exceeds the scale of 2.
<!-- /shared -->

## Calculate the samples

The parameter `width` gives the coordinate scale. Index 8 is the origin of the centered record.

```js
import { generate1D } from '@nuthatch/math/generate1d'

function power(exponent) {
  return generate1D({
    type: 'monomial', dimension: 16,
    params: { amplitude: 1, center: 0, width: 2, exponent }
  }).real
}

const square = power(2)
const cube = power(3)
console.table([-4, -2, -1, 0, 1, 2, 4].map(x => ({
  Position: x, Square: square[8 + x], Cube: cube[8 + x]
})))
```

<!-- shared:definition -->
## Description

The **monomial** function raises a normalized argument to an integer power, creating polynomial curves of various degrees. This is one of the most fundamental mathematical functions, forming the basis for polynomial approximations and Taylor series.

$$f(x) = A_0 \cdot \left(\frac{x - x_0}{b}\right)^n$$
<!-- /shared -->

<!-- shared:symmetry -->
## Symmetry by Exponent

The exponent $n$ determines the symmetry about $x_0$. The shapes below use positive amplitude.

| Exponent | Name      | Symmetry | Shape                        |
| -------- | --------- | -------- | ---------------------------- |
| $n = 0$  | Constant  | Even     | Horizontal line at $A_0$     |
| $n = 1$  | Linear    | Odd      | Straight line through $(x_0,0)$ |
| $n = 2$  | Quadratic | Even     | Parabola (U-shape)           |
| $n = 3$  | Cubic     | Odd      | S-curve through $(x_0,0)$       |
| $n = 4$  | Quartic   | Even     | Flatter near the center than the quadratic           |
| $n = 5$  | Quintic   | Odd      | S-curve, flatter near the center than the cubic              |

## Even Exponents ($n = 2, 4, 6, ...$)

Even-power monomials are **even functions** about $x_0$:

- Minimum at $x_0$ for positive amplitude, maximum for negative amplitude
- Symmetric about the vertical line $x = x_0$
- Same sign on both sides of $x_0$

Set $A_0=1$, $x_0=0$, and Scale $b=2$. At $x=1$ the quadratic gives $1/4$ and the quartic gives $1/16$. At $x=4$ they give $4$ and $16$.

## Odd Exponents ($n = 1, 3, 5, ...$)

Odd-power monomials are **odd functions** about $x_0$:

- Pass through $(x_0, 0)$
- Antisymmetric: $f(x_0 + \Delta) = -f(x_0 - \Delta)$
- Change sign across $x_0$ when the amplitude is nonzero

Higher odd exponents create flatter regions near $x_0$ with steeper tails.
<!-- /shared -->

<!-- shared:applications -->
## Applications

### Polynomial Approximation

Monomials are the building blocks of polynomial approximations (Taylor series, curve fitting).

### Modeling Physical Phenomena

- $n = 2$: Potential energy wells, lens aberrations
- $n = 3$: Cubic nonlinearities in materials
- An even power greater than two in a decaying exponential, such as $\exp[-(x/b)^4]$, gives a super-Gaussian beam profile with a flatter center than a Gaussian.

### Signal Processing

Power functions appear in companding, gamma correction, and nonlinear transformations.
<!-- /shared -->

## How to check the calculation

The [monomial generator](../src/signals/generators/kernels.js) uses an
[integer exponent from 0 to 20](../src/signals/generators/polynomialParameters.js) and
a finite nonzero scale. Multiply each square in the table by half its
position to recover the corresponding cube. A negative scale reverses
the sign of every odd power and leaves even powers unchanged. Exponent
zero gives the amplitude even at the center.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=monomial) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:monomial). Equations last checked by GPT-6.3 Astra Max on 2026-12-29. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
