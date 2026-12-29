# Triangle Wave

<!-- Generated from Chirplet article metadata -->

## Summary

Repeating triangle waveform. Contains only odd harmonics with rapid $1/n^2$ decay.

$$
A_0 \cdot \left(1 - 4\left|v - \lfloor v + \tfrac{1}{2} \rfloor\right|\right), \quad v = \frac{x - x_0}{X_0} + \frac{\phi_0}{2\pi}
$$

## Parameters

- **Amplitude** ($A_0$) — Peak amplitude of the waveform. Output lies in $[-|A_0|,+|A_0|]$; negative amplitude reverses peaks and troughs.
- **Center** ($x_0$) — This position sets the reference for the waveform. With Initial Phase set to zero, the value here is A₀.
- **Period** ($X_0$) — Spatial period — the distance for one complete triangle cycle.
- **Initial Phase** ($\phi_0$) — Initial phase offset in radians. At $\phi_0 = 0$, the center value is $A_0$.

## Properties

- For nonzero amplitude, the waveform repeats indefinitely
- Contains only odd harmonics (1, 3, 5, ...) with amplitudes $\propto 1/n^2$
- Continuous everywhere but has corners (derivative discontinuities)
- Even symmetry about peaks; odd symmetry about zero crossings

---

<!-- End generated reference -->

<!-- shared:example -->
## How much does a triangle wave change in one sample?

Start at the peak of a triangle wave of amplitude 2, period 8,
center 0 and zero initial phase. A half period spans four samples.
The wave falls from 2 to $-2$ during that half period.

| Position | Value |
| --- | --- |
| 0 | 2 |
| 1 | 1 |
| 2 | 0 |
| 3 | -1 |
| 4 | -2 |
| 5 | -1 |
| 6 | 0 |
| 7 | 1 |
| 8 | 2 |

Each step down changes the value by $-4/4=-1$. At the trough
the slope reverses, so the next four steps each add 1. The values
at positions 2 and 6 are both zero, but the slopes have opposite signs.
<!-- /shared -->

## Calculate the samples

With `zeroCentered: false`, the 16 sample positions run from 0 to 15. Each position equals its array index. The parameter `width` is the full period of the wave. The offset `phase` is in radians.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'triangle-wave', dimension: 16, zeroCentered: false,
  params: { amplitude: 2, center: 0, width: 8, phase: 0 }
})

console.table([0, 1, 2, 3, 4, 5, 6, 7, 8].map(x => ({
  Position: x, 'Value': real[x]
})))
```

<!-- shared:definition -->
## Definition

The **triangle wave** is a periodic waveform that rises and falls linearly.

$$f(x) = A_0 \left(1 - 4\left|v - \lfloor v + \tfrac{1}{2} \rfloor\right|\right), \quad v = \frac{x - x_0}{X_0} + \frac{\phi_0}{2\pi}$$

The expression $v - \lfloor v + \frac{1}{2}\rfloor$ computes the signed distance from $v$ to the nearest integer, keeping the result in $[-\frac{1}{2}, \frac{1}{2})$. The absolute value folds this into a "V" shape, and the unit-amplitude waveform spans $[-1,+1]$ before multiplication by $A_0$.

For positive amplitude, the wave peaks at integer values of $v$ and has troughs at half-integer values. Since $v = 0$ when $x = x_0$ and $\phi_0 = 0$, the wave peaks at the center by default.

### Alternative Definitions

$$f(x) = A_0 \left(1 - 2\left|\mathrm{SAW}[v]\right|\right)$$

$$f(x) = A_0 \cdot \frac{2}{\pi}\arcsin(\cos 2\pi v)$$
<!-- /shared -->

<!-- shared:harmonics -->
## Harmonic Structure

For positive amplitude and zero phase the center is a peak. In the phase
variable $v$, the odd cosine coefficients have the sign of $A_0$ and
their magnitudes decay as $1/n^2$.

$$f(x) = A_0 \cdot \frac{8}{\pi^2} \sum_{n=1,3,5,\ldots} \frac{1}{n^2} \cos(2\pi n v)$$

| Harmonic          | Relative Amplitude |
| ----------------- | ------------------ |
| 1st (fundamental) | 1.000              |
| 3rd               | 0.111              |
| 5th               | 0.040              |
| 7th               | 0.020              |
| 9th               | 0.012              |
<!-- /shared -->

<!-- shared:comparison -->
## Relationship to Bounded Triangle

For nonzero amplitude and positive half-width $b$, this periodic triangle wave differs from the bounded `triangle` function:

| Property   | Bounded Triangle          | Triangle Wave          |
| ---------- | ------------------------- | ---------------------- |
| Support    | $[x_0-b,x_0+b]$ | Infinite               |
| Repetition | Single peak               | Repeating pattern      |
| Use case   | Windowing, envelopes      | Oscillators, waveforms |

## Derivative, Mean and Sampling

Away from corners, the derivative of the normalized periodic triangle is
$`-4\,\mathrm{SGN}[\sin(2\pi v)]`$. It alternates between +4 and −4; at the
corners the ordinary derivative is undefined. This is the square-wave
relationship, with the appropriate phase and scale.

Over a period, the mean is zero and the mean square is $A_0^2/3$. The continuous
Fourier series includes infinitely many odd harmonics. Sampling can alias the
higher harmonics; a finite FFT is not an exact copy of that infinite series.
<!-- /shared -->

## How to check the calculation

The [triangle wave generator](../src/signals/generators/waves.js) measures the distance to the
nearest complete turn. Check one period using straight lines through
$(0,2)$, $(4,-2)$ and $(8,2)$. At the corners the ordinary derivative
is undefined. A difference between adjacent samples gives the slope
on just one of the adjoining segments.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=triangle-wave) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:triangle-wave). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
