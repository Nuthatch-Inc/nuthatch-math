# Absolute Monomial

<!-- Generated from Chirplet article metadata -->

## Summary

An even power-law profile $A_0|x|^n$. The exponent controls flatness and smoothness; negative amplitude inverts the curve.

$$
A_0 \cdot \left|\frac{x - x_0}{b}\right|^n
$$

## Parameters

- **Amplitude** ($A_0$) — Vertical scaling factor. Multiplies the entire function.
- **Center** ($x_0$) — Horizontal shift; zero at the center when the exponent is positive
- **Scale** ($b$) — Horizontal scale factor. The function reaches $A_0$ at $x = x_0 \pm b$.
- **Exponent** ($n$) — Integer from 0 to 20. Zero gives a constant; 1 gives a V-shape; 2 gives a parabola.

## Properties

- A nonzero amplitude gives infinite support
- Always even symmetry about $x_0$ (regardless of exponent)
- Always non-negative when $A_0 \gt 0$
- For $n\gt0$, center value is zero: a minimum for positive amplitude, maximum for negative
- $n=0$: constant $A_0$, including at the center
- $n=1$: V-shape (absolute value)
- $n=2$: parabola (same as regular monomial)

---

<!-- End generated reference -->

<!-- shared:example -->
## Can an odd power give a symmetric curve?

Use the absolute value of a cube with center 1, scale 2 and
amplitude 1. The normalized distance is $|x-1|/2$. Positions on
opposite sides of the center have matching distances.

| Position | Value |
| --- | --- |
| -3 | 8.000 |
| -1 | 1.000 |
| 0 | 0.125 |
| 1 | 0.000 |
| 2 | 0.125 |
| 3 | 1.000 |
| 5 | 8.000 |

Position 0 and position 2 both lie one sample from the center,
so both give $(1/2)^3=1/8$. At twice the distance the value is 1,
eight times as large. The absolute value removes the sign of the
coordinate before the signed amplitude scales the result.
<!-- /shared -->

## Calculate the samples

The 16 samples run from -8 to 7. Array index 8 holds the value at $x=0$.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'abs-monomial', dimension: 16,
  params: { amplitude: 1, center: 1, width: 2, exponent: 3 }
})

console.table([-3, -1, 0, 1, 2, 3, 5].map(x => ({
  Position: x, 'Value': real[8 + x]
})))
```

<!-- shared:definition -->
## Description

The **absolute monomial** takes the absolute value of an integer power, then
multiplies it by the signed amplitude. It is even about its center, with the
same sign on both sides. The exponent can be any integer from 0 through 20.
A negative amplitude inverts the profile. Changing the sign of a
nonzero scale leaves the absolute value unchanged.

$$f(x) = A_0 \cdot \left|\frac{x - x_0}{b}\right|^n$$

The function is normalized so that $f(x_0 \pm b) = A_0$.
<!-- /shared -->

<!-- shared:symmetry -->
## Comparison with Regular Monomial

| Property | Monomial                  | Abs Monomial              |
| -------- | ------------------------- | ------------------------- |
| Symmetry | Depends on $n$            | Always even               |
| Sign     | Changes sign across the center for odd $n$ and nonzero $A_0$ | Follows the sign of $A_0$ wherever the value is nonzero |
| At $x_0$, $n\gt0$ | Zero                | Zero                      |

At $n=0$, both functions are constant $A_0$, including at the center.

## Effect of Exponent

The shapes below use positive amplitude.

| Exponent       | Shape                    | Cusp at $x_0$?     |
| -------------- | ------------------------ | ------------------ |
| $n = 1$        | V-shape                  | Yes (sharp corner) |
| $n = 2$        | Parabola                 | No (smooth)        |
| $n = 3$        | Flat at the center       | No; twice continuously differentiable |
| $n = 4$        | Flatter near the center than the quadratic         | No (smooth)        |
| Larger $n$     | Flatter center, steeper outer growth | No sharp corner; higher-order smoothness depends on parity |

### Smoothness of Odd Powers

For nonzero amplitude, only $n=1$ has a sharp, non-differentiable corner. For odd $n\ge3$, the first
$n-1$ derivatives are continuous; the $`n`$th derivative jumps at the center. In particular, $|x|^3$ has zero slope and curvature
at the center, not a corner.

Raising the exponent from 2 to 4 brings the curve closer to zero near the
center. Halfway from $x_0$ to $x_0+b$, the value drops from $A_0/4$ to
$A_0/16$ for positive amplitude. Both curves reach $A_0$ at $x_0+b$,
where the fourth power has twice the slope of the quadratic. Beyond one
scale length, $|x-x_0|\gt|b|$, the magnitude grows without bound as $n$
increases for any nonzero amplitude.

### Even Exponents Are Smooth

For even $n$, the function is smooth everywhere (identical to the regular monomial since even powers are already non-negative).
<!-- /shared -->

<!-- shared:uses -->
## Special Cases

### $n = 1$: Absolute Value Function

$$f(x) = A_0 \cdot \left|\frac{x - x_0}{b}\right|$$

The classic V-shape, fundamental in:

- L1 norm / Manhattan distance
- Piecewise linear approximations
- Robust regression (least absolute deviations)

### $n = 2$: Parabola

$$f(x) = A_0 \cdot \left(\frac{x - x_0}{b}\right)^2$$

Identical to the regular monomial with $n=2$ since squares are nonnegative.

## Applications

### Robust Statistics

The absolute value ($n=1$) is less sensitive to outliers than squared error ($n=2$), making it useful in robust estimation.

### Piecewise Models

Adding the one-sided ramps $\max(x,0)$ and $\max(-x,0)$ gives the V-shape $|x|$.

### Wavefront Aberrations

In optics, power-law phase errors model various aberrations (defocus, spherical aberration).
<!-- /shared -->

## How to check the calculation

The [absolute monomial generator](../src/signals/generators/kernels.js) uses [scaled integer powers](../src/signals/generators/scaledArithmetic.js).
With amplitude 1, taking the magnitude of each ordinary cubic value
reproduces this table. With amplitude $-1$, negate those magnitudes.
Exponents must be integers from 0 through 20, and the scale must
be finite and nonzero. Large powers can exceed floating-point range.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=abs-monomial) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:abs-monomial). Equations last checked by GPT-6.3 Astra Max on 2026-12-29. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
