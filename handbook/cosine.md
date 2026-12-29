# Sinusoid (Cosine)

<!-- Generated from Chirplet article metadata -->

## Summary

A harmonic oscillation with adjustable signed amplitude, period, horizontal shift and phase.

$$
A_0\cos\left[\frac{2\pi}{X_0}(x-x_0)+\phi_0\right]
$$

## Parameters

- **Amplitude** ($A_0$) — Signed amplitude; the range is −|A₀| to +|A₀|
- **Center** ($x_0$) — Horizontal reference position; the value there is A₀ cos(φ₀)
- **Period** ($X_0$) — Distance for one complete cycle; frequency is its reciprocal
- **Initial Phase** ($\phi_0$) — Phase offset at the center, stored in radians

## Properties

- Repeats after one period; frequency is $1/X_0$ for positive period.
- Range $[-|A_0|,|A_0|]$; zero mean over a complete period.
- Mean-square value $A_0^2/2$; RMS value $|A_0|/\sqrt2$.
- Even about the center when phase is an integer multiple of $\pi$.
- Phase and horizontal shift together determine the positions of peaks.

---

<!-- End generated reference -->

<!-- shared:example -->
## Why does a quarter turn change a cosine into a negative sine?

Use amplitude 2, period 8 and center 0. Compare initial phase
zero with $\pi/2$ radians. Each step to the right advances the
angle by $\pi/4$, so the added phase advances the wave by two samples.

| Position | Zero phase | Quarter turn |
| --- | --- | --- |
| 0 | 2.000000 | 0.000000 |
| 1 | 1.414214 | -1.414214 |
| 2 | 0.000000 | -2.000000 |
| 4 | -2.000000 | 0.000000 |
| 6 | 0.000000 | 2.000000 |
| 8 | 2.000000 | 0.000000 |

At $x=2$ the original angle is $\pi/2$. Adding a quarter turn
takes the angle to $\pi$, where the cosine is $-1$. The shifted
wave therefore reaches $-2$ where the ordinary sine of amplitude 2
reaches $+2$. At $x=6$ the signs reverse.
<!-- /shared -->

## Calculate the samples

Use `width` for the period and `phase` for the angle in radians. The 16 sample positions begin at zero.

```js
import { generate1D } from '@nuthatch/math/generate1d'

function wave(phase) {
  return generate1D({
    type: 'cosine', dimension: 16, zeroCentered: false,
    params: { amplitude: 2, center: 0, width: 8, phase }
  }).real
}

const original = wave(0)
const advanced = wave(Math.PI / 2)
console.table([0, 1, 2, 4, 6, 8].map(x => ({
  Position: x, 'Zero phase': original[x], 'Quarter turn': advanced[x]
})))
```

## Period and initial phase

<!-- shared:definition -->
Easton's Chapter 6, equations 6.19–6.21, writes a sinusoid as
$A_0\cos[2\pi\xi_0x+\phi_0]$, with frequency $\xi_0=1/X_0$ in cycles per
coordinate unit. Allowing a horizontal reference position $x_0$ gives

$$
f(x)=A_0\cos\left[\frac{2\pi}{X_0}(x-x_0)+\phi_0\right].
$$

**Amplitude** may be positive, negative or zero. The peak magnitude is $|A_0|$;
a negative amplitude reverses the waveform's sign.

**Period** measures the distance for one cycle. A period of 8 gives
a frequency of $1/8$ cycle per coordinate unit. If the coordinates are
sample indices and the sample rate is $f_s$, the physical frequency
is $f_s/X_0$ Hz.

**Center** ($x_0$) sets the reference position. **Initial Phase** ($\phi_0$)
sets the angle at that position.
The value there is $f(x_0)=A_0\cos\phi_0$. With zero phase, the center
is a maximum for positive amplitude and a minimum for negative amplitude.
<!-- /shared -->

<!-- shared:phase -->
## Phase, translation and symmetry

Writing $\beta=\phi_0-2\pi x_0/X_0$ gives $f(x)=A_0\cos[2\pi x/X_0+\beta]$.
Only this combined phase determines the waveform. Increasing phase by $\phi$
has the same effect as moving the center left by $\phi X_0/(2\pi)$.

$$
\cos(\Phi+\pi/2)=-\sin\Phi,\qquad
\cos(\Phi-\pi/2)=\sin\Phi.
$$

The basic cosine is even, but an arbitrary phase-offset waveform need not be.
For nonzero amplitude it is even about $x_0$ when $\phi_0$ is an integer multiple
of $\pi$, and even about zero when $\beta$ is an integer multiple of $\pi$.
A phase of $\pi/2$ modulo $\pi$ gives an odd waveform about the corresponding
reference point.

## Mean, power and area

For any starting position and phase, the integral over a complete period is
zero. Over the same interval, the mean-square value is $A_0^2/2$, so the RMS
value is $|A_0|/\sqrt2$. These are continuous-period properties.

A nonzero infinite cosine has infinite squared-magnitude energy. Its ordinary
whole-line area integral **does not converge**: adding more positive and negative
lobes keeps changing the partial integral. “Zero area” for this infinite signal
means cancellation over complete periods or a specified generalized limit,
not an ordinary convergent improper integral. For example, multiplying an
unshifted cosine by $e^{-\epsilon|x|}$ and taking $\epsilon\to0^+$ gives zero
for nonzero frequency.
<!-- /shared -->

<!-- shared:fourier -->
## Continuous Fourier transform

Use $`\widehat f(\xi)=\int f(x)e^{-2\pi\mathrm{i}\xi x}\,dx`$. An infinite
sinusoid has a distributional spectrum. With $\xi_0=1/X_0$ and combined phase
$\beta=\phi_0-2\pi\xi_0x_0$,

$$
\widehat f(\xi)=\frac{A_0}{2}\left[
 e^{\mathrm{i}\beta}\delta(\xi-\xi_0)
 +e^{-\mathrm{i}\beta}\delta(\xi+\xi_0)\right].
$$

The coefficients are complex conjugates, as expected for a real-valued signal.
Their magnitudes are equal. For zero combined phase, both equal the real value
$A_0/2$; a general phase changes their angles. A **real even** signal has a real
even Fourier transform, while being even alone does not ensure reality for a
complex-valued signal.

Equation 6.20's Euler identity explains the pair:

$$
A_0\cos\Phi=\frac{A_0}{2}(e^{\mathrm{i}\Phi}+e^{-\mathrm{i}\Phi}).
$$
<!-- /shared -->

<!-- shared:sampling -->
## Finite samples and FFTs

A finite array is a sampled, windowed observation of the cosine. With unit
sample spacing, an integer number $k$ of cycles in $N$ samples, and distinct
positive/negative bins, the unnormalized DFT has two coefficients of magnitude
$N|A_0|/2$. For a DFT taken from the first stored sample, the phases
include that sample’s coordinate. An FFT that first moves the sample at
$x=0$ to index 0 measures phase from that position, so the two phase factors are $e^{\pm\mathrm{i}\beta}$.
A different FFT normalization changes their scale.

If the window contains a noninteger number of cycles, energy spreads across
bins (spectral leakage), and the sample mean need not be zero. Frequencies above
half a cycle per sample alias. At DC or an even-length array's Nyquist frequency,
the two conjugate contributions land in the same bin; the distinct-pair rule
must not be applied twice. Sample RMS need not equal the continuous RMS in these
degenerate cases or on a noncoherent finite window.

## Uses

Cosines model harmonic oscillation and provide real Fourier basis functions.
They are useful for demonstrating phase shifts, interference, sampling,
aliasing, spectral leakage and the real part of a complex exponential.
<!-- /shared -->

## How to check the calculation

The [cosine generator](../src/signals/generators/waves.js) uses the [sinusoid phase calculation](../src/signals/generators/sinusoidParameters.js).
Check the shift directly by comparing the right column at position 0
with the left at position 2, then the right at 2 with the left at 4.
The [finite transform](fft.md) of these 16 samples resolves two
full cycles. Changing the record length to 15 leaves a fraction of a
cycle at the end and spreads the spectrum across bins.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=cosine) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:cosine). Equations last checked by GPT-6.3 Astra Max on 2026-12-27. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-29.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
