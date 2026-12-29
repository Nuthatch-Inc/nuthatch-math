# Line

<!-- Generated from Chirplet article metadata -->

## Summary

Linear function (ramp) with adjustable slope passing through a specified center point. A nonzero slope gives infinite support and odd symmetry about the zero crossing.

$$
A_0 \cdot \frac{x - x_0}{b}
$$

## Parameters

- **Amplitude** ($A_0$) — Slope scaling factor. The line passes through $(x_0 + b, A_0)$, giving slope $A_0/b$.
- **Center** ($x_0$) — Horizontal position where a nonzero-slope line crosses zero.
- **Scale** ($b$) — Nonzero horizontal scale, positive or negative. The line reaches amplitude $A_0$ at $x_0+b$.

## Properties

- A nonzero amplitude gives infinite support
- Slope: $m = A_0 / b$
- A nonzero-slope line crosses zero at $x=x_0$
- Odd symmetry about $(x_0, 0)$
- Integral over any interval symmetric about the center is zero; the full-line improper integral diverges for nonzero amplitude

---

<!-- End generated reference -->

<!-- shared:example -->
## Why does a line through the origin have a negative sample mean?

Use amplitude 1, center 0 and scale 2. The slope is $1/2$. On a
centered grid of length 16, inspect both endpoints and a pair of
samples on either side of zero.

| Position | Value |
| --- | --- |
| -8 | -4.0 |
| -7 | -3.5 |
| -2 | -1.0 |
| 0 | 0.0 |
| 2 | 1.0 |
| 7 | 3.5 |

Each positive position from 1 through 7 pairs with a negative
position of equal magnitude. The paired values cancel. Position
$-8$ remains, with value $-4$. Dividing this leftover value by
all 16 samples gives a mean of $-0.25$.
<!-- /shared -->

## Calculate the samples

The 16 samples run from -8 to 7. Array index 8 holds the value at $x=0$.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'line', dimension: 16,
  params: { amplitude: 1, center: 0, width: 2 }
})

console.table([-8, -7, -2, 0, 2, 7].map(x => ({
  Position: x, 'Value': real[8 + x]
})))
```

## What sets the slope?

<!-- shared:slope -->
The **line** function is a simple linear ramp defined by its zero crossing and slope. The function increases (or decreases) at a constant rate determined by the amplitude and scale parameters.

$$f(x) = A_0 \cdot \frac{x - x_0}{b}$$

The line passes through two key points:

- $(x_0, 0)$ — the zero crossing for nonzero slope
- $(x_0 + b, A_0)$ — defines the slope

## Slope Calculation

The slope $m$ is determined by the ratio of amplitude to width:

$$m = \frac{A_0}{b}$$

| $A_0$ | $b$ | Slope | Description      |
| ----- | --- | ----- | ---------------- |
| 1     | 1   | 1     | Ascending    |
| 1     | 2   | 0.5   | Gentle ascending |
| 2     | 1   | 2     | Steep ascending  |
| -1    | 1   | -1    | Descending   |
<!-- /shared -->

<!-- shared:parameters -->
## Parameter Effects

### Amplitude ($A_0$)

For a positive scale $b$, amplitude controls steepness and direction:

- $A_0 \gt 0$: ascending line (positive slope)
- $A_0 \lt 0$: descending line (negative slope)
- $|A_0|$ larger: steeper slope

### Center ($x_0$)

Shifts the line horizontally. For nonzero amplitude, the unique zero crossing occurs at $x=x_0$.

### Scale ($b$)

Horizontal stretch factor:

- $b \gt 0$: standard orientation
- $b\lt0$: reverses the slope, equivalent to negating $A_0$ at the same scale magnitude
- $b=0$: undefined and rejected by the generator
- $|b|$ larger: gentler slope for same $A_0$
<!-- /shared -->

<!-- shared:applications -->
## Applications

### Trend Modeling

Linear functions model constant-rate changes, trends, and baselines in data analysis.

### Ramp Signals

In electronics, linear ramps are used for sweep generators, time bases, and voltage-to-time conversion.

### Basis Functions

Lines serve as building blocks for piecewise-linear approximations and spline interpolation.

### Fourier Analysis

An FFT can transform the **finite sampled ramp**. A DFT describes its
periodic continuation, which generally has a jump between the last and first
samples. This creates high-frequency content. The ideal unbounded ramp has
neither finite energy nor an ordinary convergent Fourier integral; its Fourier
transform can instead be defined as a distribution. Odd symmetry gives zero
integral on a centered symmetric interval, not a finite area over the whole line.
<!-- /shared -->

## How to check the calculation

The [line generator](../src/signals/generators/kernels.js) uses the [ratio of amplitude to scale](../src/signals/generators/scaledArithmetic.js).
Change the length to 17 and the array index of the origin stays 8.
The added position 8 has value 4, bringing the sample mean to zero.
The scale may have either sign but must be finite and nonzero.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=line) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:line). Equations last checked by GPT-6.3 Astra Max on 2026-12-29. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-29.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
