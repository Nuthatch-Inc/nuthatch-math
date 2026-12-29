# Sawtooth Wave

<!-- Generated from Chirplet article metadata -->

## Summary

Periodic sawtooth waveform with all harmonics (odd and even). A linear ramp that resets at each period boundary, fundamental for subtractive synthesis and Fourier series demonstrations.

$$
A_0 \cdot 2\left(u - \lfloor u + 0.5 \rfloor\right), \quad u = \frac{x - x_0}{X_0} + \frac{\phi_0}{2\pi}
$$

## Parameters

- **Amplitude** ($A_0$) — Peak amplitude of the waveform. Magnitude is bounded by $|A_0|$; the positive-amplitude sawtooth uses the half-open range $[-A_0,A_0)$.
- **Center** ($x_0$) — Horizontal position of the waveform center (zero crossing for ascending sawtooth with zero phase).
- **Period** ($X_0$) — Spatial period—the distance for one complete sawtooth cycle.
- **Initial Phase** ($\phi_0$) — Initial phase offset in radians. Shifts the waveform horizontally. At $\phi_0 = 0$, a positive-amplitude, positive-period wave ascends through zero at $x_0$.

## Properties

- For nonzero amplitude, the waveform repeats indefinitely
- Contains all harmonics (odd and even) with amplitudes $\propto 1/n$
- A sawtooth includes even harmonics. A 50% duty cycle square wave has only odd harmonics.
- Discontinuous: vertical jump at each period boundary
- Use negative amplitude $A_0 \lt 0$ for descending (reverse) sawtooth

---

<!-- End generated reference -->

<!-- shared:example -->
## What value does the sawtooth take at the reset?

Choose amplitude 1, center 0, period 8 and zero initial phase.
The rising ramp gains $2/8=1/4$ per sample until the phase reaches
half a turn. The next ramp then starts at $-1$.

| Position | Value |
| --- | --- |
| 0 | 0.00 |
| 2 | 0.50 |
| 3 | 0.75 |
| 4 | -1.00 |
| 5 | -0.75 |
| 6 | -0.50 |
| 8 | 0.00 |

Position 3 has value $3/4$. At position 4 the normalized phase is
$u=1/2$. Subtracting the nearest integer, with ties going up, gives
$-1/2$. Doubling that result gives $-1$. The value $+1$ is approached
from the left but never taken on this rising ramp.
<!-- /shared -->

## Calculate the samples

With `zeroCentered: false`, the 16 sample positions run from 0 to 15. Each position equals its array index. The parameter `width` sets the period and `phase` is in radians.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'sawtooth-wave', dimension: 16, zeroCentered: false,
  params: { amplitude: 1, center: 0, width: 8, phase: 0 }
})

console.table([0, 2, 3, 4, 5, 6, 8].map(x => ({
  Position: x, 'Value': real[x]
})))
```

<!-- shared:definition -->
## Description

The **sawtooth wave** is a periodic waveform characterized by a linear ramp followed by an instantaneous reset. The function increases (or decreases) linearly within each period, then jumps discontinuously to restart the cycle.

For a period $X_0$ and initial phase $\phi_0$, use $u=(x-x_0)/X_0+\phi_0/(2\pi)$. Multiply the following normalized sawtooth by $A_0$.

$$\mathrm{SAW}[u] = 2\left(u - \lfloor u + 0.5 \rfloor\right)$$

where $\lfloor \cdot \rfloor$ denotes the floor function.

### How the Floor Function Creates Periodicity

To see why the pattern repeats, subtract the **nearest integer** from
$u$. The result $u - \lfloor u + 0.5 \rfloor$ gives the signed displacement
from that integer to $u$.

- When $u = 0.3$, we get $0.3 - \lfloor 0.8 \rfloor = 0.3 - 0 = 0.3$
- When $u = 0.7$, we get $0.7 - \lfloor 1.2 \rfloor = 0.7 - 1 = -0.3$
- When $u = 1.3$, we get $1.3 - \lfloor 1.8 \rfloor = 1.3 - 1 = 0.3$ (same as $u = 0.3$!)

This "wrapping" behavior keeps the result in the range $[-0.5, 0.5)$ in exact arithmetic. The factor of 2 scales this to $[-1, +1)$, producing a waveform that repeats every time $u$ increases by 1—which happens every time $x$ increases by the period $X_0$.
<!-- /shared -->

<!-- shared:harmonics -->
## Harmonic Structure

The sawtooth contains **all integer harmonics** (both odd and even). Away from its jumps, its Fourier series is:

$$\mathrm{SAW}[u] = \frac{2}{\pi} \sum_{n=1}^{\infty} \frac{(-1)^{n+1}}{n} \sin(2\pi n u)$$

At half-integer $u$, the series converges to the midpoint 0, while the generator
returns −1. Values at isolated jump points do not change the Fourier coefficients.

The $1/n$ amplitude decay means higher harmonics are progressively weaker, giving the sawtooth its characteristic "buzzy" timbre in audio applications.

| Harmonic          | Relative Amplitude |
| ----------------- | ------------------ |
| 1st (fundamental) | 1.000              |
| 2nd               | 0.500              |
| 3rd               | 0.333              |
| 4th               | 0.250              |
| 5th               | 0.200              |
<!-- /shared -->

<!-- shared:comparison -->
## Comparison with Other Waveforms

| Waveform | Harmonics               | Amplitude Decay | Character             |
| -------- | ----------------------- | --------------- | --------------------- |
| Sawtooth | All (1, 2, 3, 4, ...)   | $1/n$           | Bright, buzzy         |
| Square (50% duty) | Odd only (1, 3, 5, ...) | $1/n$           | Hollow, clarinet-like |
| Triangle | Odd only (1, 3, 5, ...) | $1/n^2$         | Soft, mellow          |
<!-- /shared -->

<!-- shared:derivative -->
## Derivative and Sampling

Between resets, the normalized sawtooth has constant derivative 2. In the sense
of distributions, its downward jumps contribute impulses:

$$
\frac{d}{du}\mathrm{SAW}[u]=2-2\sum_{k\in\mathbb{Z}}\delta(u-k-\tfrac12).
$$

Its derivative is therefore not a square wave. Over a period, the mean is zero
and the mean square of the scaled waveform is $A_0^2/3$.
<!-- /shared -->

## How to check the calculation

The [sawtooth generator](../src/signals/generators/waves.js) reduces the coordinate to one period.
Advancing the phase by $\pi$ moves the reset from position 4 to
position 0. The continuous Fourier series converges to the midpoint
at the jump, so a sum of those harmonics gives 0 there even as more
terms are included.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=sawtooth-wave) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:sawtooth-wave). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-29.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
