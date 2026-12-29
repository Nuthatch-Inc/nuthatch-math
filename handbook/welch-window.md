# Welch Window

<!-- Generated from Chirplet article metadata -->

## Summary

The Welch window is a parabolic taper that reaches zero at both edges. Welch PSD is a separate method for estimating a power spectrum by averaging spectra of windowed segments.

$$
A_0 \cdot \mathrm{WELC}\left[\frac{x - x_0}{b}\right]
$$

## Parameters

- **Amplitude** ($A_0$) — Signed value at the window center.
- **Center** ($x_0$) — Horizontal position where the window takes its center value.
- **Half Width** ($b$) — Distance from the center to either edge. The full span is $2|b|$.

## Properties

- Finite support: $|x - x_0| \leq |b|$
- Center value: $f(x_0) = A_0$
- Zero at both edges, with a jump in the slope.
- Parabolic (quadratic) shape
- Peak sidelobe: $-21$ dB

---

<!-- End generated reference -->

<!-- shared:example -->
## Why do the weights fall faster near the edge?

Use a Welch window with amplitude 1, center 0 and half-width 4.
Its parabolic profile subtracts the square of the fractional distance
from 1. Follow the weights from the peak toward the right edge.

| Position | Weight |
| --- | --- |
| 0 | 1.000000 |
| 1 | 0.937500 |
| 2 | 0.750000 |
| 3 | 0.437500 |
| 4 | 0.000000 |
| 5 | 0.000000 |

The first step lowers the weight by $1/16$. The next three
steps lower it by $3/16$, $5/16$ and $7/16$. These numerators
are the differences between consecutive squares. Once the weight
reaches zero it stays there because the window ends at position 4.
<!-- /shared -->

## Calculate the samples

The 16 samples run from -8 to 7. Array index 8 holds the value at $x=0$. The parameter `width` measures the distance from the center to either endpoint.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'welch-window', dimension: 16,
  params: { amplitude: 1, center: 0, width: 4 }
})

console.table([0, 1, 2, 3, 4, 5].map(x => ({
  Position: x, 'Weight': real[8 + x]
})))
```

<!-- shared:definition -->
## Description

The **Welch window** is a simple parabolic (quadratic) taper that reaches zero at both edges. Named after Peter D. Welch, it offers a good balance between simplicity and spectral performance.

$$w(x) = A_0 \cdot \left(1 - \left(\frac{x - x_0}{b}\right)^2\right)$$

for $|x - x_0| \leq |b|$, and zero elsewhere.

For positive amplitude this is an inverted parabola with its maximum at the center.
<!-- /shared -->

<!-- shared:spectrum -->
## Spectral Properties

| Property         | Value          |
| ---------------- | -------------- |
| Main lobe width  | ≈2.86 bins (between first zeros) |
| Peak sidelobe   | −21.3 dB       |
| Sidelobe rolloff | −12 dB/octave  |
| Coherent gain  | 0.67           |

The Welch window has moderate sidelobe suppression—better than rectangular (−13 dB) but not as good as Hann (−31 dB).

## Relationship to Other Windows

### Comparison with Hann

Both windows reach zero at the edges. The shapes differ between the center and the edges.

- Welch is parabolic; Hann is raised cosine
- Welch is simpler to compute
- Hann has better sidelobe suppression (−31 dB vs −21 dB)
- Hann has faster rolloff (−18 dB/oct vs −12 dB/oct)

### As Bounded Monomial

The Welch window is equivalent to a bounded absolute monomial with $n=2$:
$$\text{Welch} = A_0 \cdot \left(1 - |u|^2\right) \cdot \mathrm{RECT}[u/2]$$

## Edge Behavior

The Welch window is **$C^0$ continuous** (continuous but not smooth):

- Value goes to zero at edges
- The interior one-sided slopes are $\mp 2A_0/b$ at $x_0\pm b$ for $b\gt0$; the exterior slopes are zero
- The unequal one-sided slopes create a kink; the derivative at the boundary does not exist

This is in contrast to the Hann window, which has zero slope at the edges.
<!-- /shared -->

<!-- shared:method -->
## Welch's Method

**Welch’s method** estimates power spectral density by averaging modified periodograms:

1. Divide signal into overlapping segments
2. Apply a chosen taper to each segment
3. Compute periodogram of each windowed segment
4. Average the periodograms
<!-- /shared -->

<!-- shared:comparison -->
## Window Function Comparison

| Window    | Formula           | Peak Sidelobe | Complexity      |
| --------- | ----------------- | -------------- | --------------- |
| Rectangle | 1                 | −13 dB         | Trivial         |
| **Welch** | **$1 - u^2$**     | **−21 dB**     | **Very simple** |
| Hann      | $0.5(1 + \cos)$   | −31 dB         | Simple          |
| Hamming   | $0.54 + 0.46\cos$ | −43 dB         | Simple          |
| Parzen    | Piecewise cubic   | −53 dB         | Moderate        |

## Reading the Spectral Numbers

These values describe the unit-amplitude window and are approximate continuous
or long-window limits. A frequency bin here means the reciprocal of the full
window support; finite sampled windows can differ slightly. Zero-to-zero main
lobe width is distinct from the full −3 dB width (about **1.16 bins**).
<!-- /shared -->

<!-- shared:fourier -->
## Continuous Normalization and Spectrum

For a unit-amplitude window, the mean over its support is $2/3$ and the mean
square is $8/15$. With Fourier kernel $e^{-\mathrm{i} 2\pi\nu x}$, let
$z=2\pi\nu|b|$. Then

$$W(\nu)=4A_0|b|e^{-\mathrm{i} 2\pi\nu x_0}
\frac{\sin z-z\cos z}{z^3},\qquad W(0)=\frac{4A_0|b|}{3}.$$

The value at zero is the continuous limit and equals the window area.
The nonzero spectral roots satisfy $\tan z=z$; the first is near $4.4934$,
giving the quoted zero-to-zero main-lobe width of about $2.86$ bins.
<!-- /shared -->

## How to check the calculation

The [Welch generator](../src/signals/generators/windows.js) uses a [nonzero half-width](../src/signals/generators/windowParameters.js).
Reflect the weights about zero and sum them, counting the center once.
The result is 5.25. The continuous area is $4\cdot4/3\approx5.333$.
Summing a sampled parabola at unit spacing only approximates that area.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=welch-window) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:welch-window). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
