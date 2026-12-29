# Hann Window

<!-- Generated from Chirplet article metadata -->

## Summary

The Hann window reaches zero at both edges. The standard setting, Exponent 2, gives a cosine-squared curve that meets zero with a horizontal tangent. Changing the exponent changes the shape of the curve near its edges.

```math
A_0\begin{cases}\cos^n\!\left(\frac{\pi(x-x_0)}{2b}\right)&|x-x_0|\lt|b|\\0&\text{otherwise}\end{cases}
```

## Parameters

- **Amplitude** ($A_0$) — Signed value at the window center.
- **Center** ($x_0$) — Horizontal position where the window takes its center value.
- **Half Width** ($b$) — Distance from the center to either edge. The full span is $2|b|$.
- **Exponent** ($n$) — Power of the cosine function. Default is 2 (standard Hann). Higher values produce smoother windows with smaller sidelobes but wider main lobes.

## Properties

- Finite support: $|x - x_0| \leq |b|$
- Center value: $f(x_0) = A_0$
- The value is zero at both edges, $f(x_0 \pm b) = 0$. The exponent determines how smoothly the curve meets zero.
- Also known as: Hanning window, raised cosine, cosine-squared (for $n=2$)
- Peak sidelobe: $-31.5$ dB (for $n=2$)

---

<!-- End generated reference -->

<!-- shared:example -->
## Why do two overlapping Hann windows add to one?

Start with amplitude 1, center 0, half-width 4 and exponent 2.
A second copy centered at 4 overlaps the first from position 0 to
position 4. By symmetry, its weight at $x$ in that overlap is the
first window’s weight at $4-x$.

| Position | Weight |
| --- | --- |
| 0 | 1.000000 |
| 1 | 0.853553 |
| 2 | 0.500000 |
| 3 | 0.146447 |
| 4 | 0.000000 |
| 5 | 0.000000 |

Read the rows at positions 1 and 3 together. The weights add to
1, as do those at 0 and 4. At position 2 each window contributes
one half. In the overlap the weights are $\cos^2(\pi x/8)$ and
$\sin^2(\pi x/8)$. Their sum is 1. At position 5 only the second
window remains, so this argument no longer applies.
<!-- /shared -->

## Calculate the samples

The 16 samples run from -8 to 7. Array index 8 holds the value at $x=0$. The parameter `width` measures the distance from the center to either endpoint.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'hann-window', dimension: 16,
  params: { amplitude: 1, center: 0, width: 4, exponent: 2 }
})

console.table([0, 1, 2, 3, 4, 5].map(x => ({
  Position: x, 'Weight': real[8 + x]
})))
```

<!-- shared:definition -->
## Description

The **Hann window** (also called the Hanning window) is a raised cosine function that smoothly tapers from its center value to zero at the edges. It is one of the most commonly used window functions in spectral analysis.

The generalized form uses a cosine raised to the power $n$:

$$w(x) = A_0 \cdot \cos^n\left[\frac{\pi(x - x_0)}{2b}\right]$$

for $|x - x_0| \leq |b|$, and zero elsewhere.

For the standard Hann window ($n = 2$), this is equivalent to the raised cosine form:

$$w(x) = A_0 \cdot \frac{1}{2}\left(1 + \cos\left[\pi \frac{x - x_0}{b}\right]\right)$$

## The Exponent Parameter

The exponent $n$ controls the shape of the window. The generator accepts real values
from 1 through 10, including fractions; the cosine is nonnegative inside its
support, so fractional powers stay real. The standard Hann is $n=2$.

| Exponent | Name              | Sidelobe Level | Main Lobe Width |
| -------- | ----------------- | -------------- | --------------- |
| $n = 1$  | Half-cycle cosine | −23 dB         | Narrower        |
| $n = 2$  | Standard Hann     | −31.5 dB       | Medium          |
| $n = 3$  | Cubed cosine      | −39 dB         | Wider           |
| $n = 4$  | Squared Hann      | −46.7 dB         | Wide            |

Higher exponents produce windows that:

- Decay more smoothly near the edges
- Have smaller sidelobes (better dynamic range)
- Have wider main lobes (reduced frequency resolution)
- Resemble a narrowing Gaussian near the center for large $n$; a fixed-width Gaussian limit requires rescaling the horizontal coordinate
<!-- /shared -->

<!-- shared:forms -->
## Alternative Forms

For $n=2$, the Hann window can be expressed in the two equivalent forms below.
Each is restricted to $|x-x_0|\leq |b|$ and is zero outside.

### Cosine-Squared Form

$$w(x) = A_0 \cdot \cos^2\left[\frac{\pi(x - x_0)}{2b}\right]$$

This form clearly shows the Hann window as a squared cosine, which helps explain its smooth tapering to zero at the edges.

### Raised Cosine Form

$$w(x) = A_0 \cdot \frac{1}{2}\left(1 + \cos\left[\pi \frac{x - x_0}{b}\right]\right)$$

Using the identity $\cos^2(\theta) = \frac{1}{2}(1 + \cos(2\theta))$, both forms produce identical results.

### Generalized Form

For any supported exponent, check the distance from the center before
raising the cosine to a power. This keeps the base nonnegative even when
the exponent is fractional.

```math
w(x)=
\begin{cases}
A_0\cos^n\!\left[\dfrac{\pi(x-x_0)}{2b}\right] & |x-x_0|\lt|b|,\\ 0 & \text{otherwise}.
\end{cases}
```

The standard Hann window uses $n=2$. Increasing $n$ produces smoother
edges and smaller sidelobes but widens the main lobe.
<!-- /shared -->

<!-- shared:spectrum -->
## Spectral Properties

| Property         | Value          |
| ---------------- | -------------- |
| Main lobe width  | ≈4 bins (between first zeros) |
| Peak sidelobe   | −31.5 dB       |
| Sidelobe rolloff | −18 dB/octave  |
| Scalloping loss  | 1.42 dB        |
| Coherent gain  | 0.50           |

The key feature of the Hann window is its **−18 dB/octave sidelobe rolloff**, much faster than the −6 dB/octave of the Hamming window. This makes distant sidelobes negligibly small.
<!-- /shared -->

<!-- shared:overlap -->
## Smooth Edges and Overlap-Add

For the standard exponent $n=2$, the value and first derivative reach zero at
both edges. This reduces discontinuities when a signal is tapered. It does
not by itself guarantee reconstruction with arbitrary overlap or sampling.

The continuous, compactly supported window satisfies

$$\sum_{m\in\mathbb Z}w(x-mb)=A_0$$

for all $x$ when $n=2$: neighboring windows are spaced by the half-width $b$.
The simpler two-window identity holds only over their shared interval,
not for every $x$ on the real line.
<!-- /shared -->

<!-- shared:comparison -->
## Window Function Comparison

| Window    | Edge Behavior   | Sidelobe Rolloff | Best For            |
| --------- | --------------- | ---------------- | ------------------- |
| Rectangle | Discontinuous   | −6 dB/oct        | Resolution          |
| **Hann**  | Smooth to 0     | **−18 dB/oct**   | **General purpose** |
| Hamming   | Non-zero (0.08) | −6 dB/oct        | Peak sidelobe      |
| Blackman  | Smooth to 0     | −18 dB/oct       | Dynamic range       |

## Reading the Spectral Numbers

These values describe the unit-amplitude window with $n=2$ and are approximate continuous
or long-window limits. A frequency bin here means the reciprocal of the full
window support; finite sampled windows can differ slightly. Zero-to-zero main
lobe width is distinct from the full −3 dB width (about **1.44 bins**).
<!-- /shared -->

<!-- shared:sampling -->
## Parameters and Sampling

Amplitude and center must be finite, half-width must be finite and nonzero,
and the exponent must lie in the supported interval $1\leq n\leq10$.
Negative widths in expressions give the same even profile. The endpoints are
exactly zero. At $n=1$ the first derivative jumps there; at $n=2$ the first
derivative is continuous but the second derivative jumps. Edge smoothness
therefore depends on the selected exponent.
<!-- /shared -->

## How to check the calculation

The [Hann generator](../src/signals/generators/windows.js) raises a cosine to a
[real exponent from 1 to 10](../src/signals/generators/windowParameters.js). Change
the exponent to 4 and check the overlap at position 2. Each
contribution is now $1/4$, so the sum is $1/2$. The constant
sum in the table requires exponent 2 and the specified spacing.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=hann-window) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:hann-window). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
