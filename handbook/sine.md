# Sinusoid (Sine)

<!-- Generated from Chirplet article metadata -->

## Summary

A harmonic oscillation with adjustable signed amplitude, period, horizontal shift and phase.

$$
A_0\sin\left[\frac{2\pi}{X_0}(x-x_0)+\phi_0\right]
$$

## Parameters

- **Amplitude** ($A_0$) — Signed amplitude; the range is −|A₀| to +|A₀|
- **Center** ($x_0$) — Horizontal reference position; the value there is A₀ sin(φ₀)
- **Period** ($X_0$) — Distance for one complete cycle; frequency is its reciprocal
- **Initial Phase** ($\phi_0$) — Phase offset at the center, stored in radians

## Properties

- Repeats after one period; frequency is $1/X_0$ for positive period.
- Range $[-|A_0|,|A_0|]$; zero mean over a complete period.
- Mean-square value $A_0^2/2$; RMS value $|A_0|/\sqrt2$.
- Odd about the center when phase is an integer multiple of $\pi$.
- Phase and horizontal shift together determine the positions of zero crossings.

---

<!-- End generated reference -->

<!-- shared:example -->
## How far does a quarter turn move the crest of a sine?

Use amplitude 2, period 8 and center 0. Compare a sine that starts
at phase zero with one that starts at $\pi/2$ radians. A quarter
turn corresponds to a quarter of the period, or two samples.

| Position | Zero phase | Quarter turn |
| --- | --- | --- |
| 0 | 0.000000 | 2.000000 |
| 1 | 1.414214 | 1.414214 |
| 2 | 2.000000 | 0.000000 |
| 4 | 0.000000 | -2.000000 |
| 6 | -2.000000 | 0.000000 |
| 8 | 0.000000 | 2.000000 |

The original crest at position 2 moves left to 0. Its trough
at 6 moves to 4. The shifted wave has the values of a cosine with
amplitude 2 and zero initial phase. A positive phase advance moves
both features toward smaller positions for a positive period.
<!-- /shared -->

## Calculate the samples

Use `width` for the period and `phase` for the angle in radians. The 16 sample positions begin at zero.

```js
import { generate1D } from '@nuthatch/math/generate1d'

function wave(phase) {
  return generate1D({
    type: 'sine', dimension: 16, zeroCentered: false,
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
Easton's Chapter 6 describes sine as a quarter-cycle shift of cosine. Equation
6.23 uses $\cos(\Phi-\pi/2)=\sin\Phi$. The scaled sine has the form

$$
f(x)=A_0\sin\left[\frac{2\pi}{X_0}(x-x_0)+\phi_0\right].
$$

**Amplitude** may be positive, negative or zero. The peak magnitude is $|A_0|$;
a negative amplitude reverses the waveform's sign.

**Period** measures the distance for one cycle. A period of 8 gives
a frequency of $1/8$ cycle per coordinate unit. If the coordinates are
sample indices and the sample rate is $f_s$, the physical frequency
is $f_s/X_0$ Hz.

**Center** ($x_0$) sets the reference position. **Initial Phase** ($\phi_0$)
sets the angle at that position.
The value there is $f(x_0)=A_0\sin\phi_0$. For nonzero amplitude, the
sine crosses zero at the center whenever $\phi_0$ is an integer multiple
of $\pi$.
<!-- /shared -->

<!-- shared:phase -->
## Phase, translation and symmetry

Writing $\beta=\phi_0-2\pi x_0/X_0$ gives $f(x)=A_0\sin[2\pi x/X_0+\beta]$.
Only this combined phase determines the waveform. Increasing phase by $\phi$
has the same effect as moving the center left by $\phi X_0/(2\pi)$.

$$
\sin(\Phi+\pi/2)=\cos\Phi,\qquad
\sin(\Phi-\pi/2)=-\cos\Phi.
$$

The basic sine is odd, but an arbitrary phase-offset waveform need not be.
For nonzero amplitude it is odd about $x_0$ when $\phi_0$ is an integer multiple
of $\pi$, and odd about zero when $\beta$ is an integer multiple of $\pi$.
A phase of $\pi/2$ modulo $\pi$ gives an even waveform about the corresponding
reference point.

## Mean, power and area

For any starting position and phase, the integral over a complete period is
zero. Over the same interval, the mean-square value is $A_0^2/2$, so the RMS
value is $|A_0|/\sqrt2$. These are continuous-period properties.

A nonzero infinite sine has infinite squared-magnitude energy. Its ordinary
whole-line area integral **does not converge**: neither one-sided integral
approaches a limit. An odd sine does cancel exactly over every symmetric
interval $[-R,R]$, giving a Cauchy principal value of zero. That symmetric
cancellation is a different definition from the ordinary improper integral.
<!-- /shared -->

<!-- shared:fourier -->
## Continuous Fourier transform

Use $`\widehat f(\xi)=\int f(x)e^{-2\pi\mathrm{i}\xi x}\,dx`$. An infinite
sinusoid has a distributional spectrum. Euler's identity gives

$$
A_0\sin\Phi=\frac{A_0}{2\mathrm{i}}
\left(e^{\mathrm{i}\Phi}-e^{-\mathrm{i}\Phi}\right).
$$

With $\xi_0=1/X_0$ and combined phase $\beta=\phi_0-2\pi\xi_0x_0$,

$$
\widehat f(\xi)=\frac{A_0}{2\mathrm{i}}\left[
 e^{\mathrm{i}\beta}\delta(\xi-\xi_0)
 -e^{-\mathrm{i}\beta}\delta(\xi+\xi_0)\right].
$$

For positive period and zero combined phase, the positive-frequency coefficient
is $-\mathrm{i} A_0/2$ and the negative-frequency coefficient is
$+\mathrm{i} A_0/2$. The opposite imaginary signs distinguish sine from cosine.
These two impulses encode one real oscillation frequency.

For arbitrary phase the coefficients are complex conjugates, with equal
magnitudes. They need not be purely imaginary. A **real odd** signal has a
purely imaginary, odd Fourier transform; the unshifted, zero-phase sine is
an example.
<!-- /shared -->

<!-- shared:sampling -->
## Finite samples and FFTs

A finite array is a sampled, windowed observation of the sine. With unit sample
spacing, an integer number $k$ of cycles in $N$ samples, and distinct
positive/negative bins, the unnormalized DFT has two coefficients of magnitude
$N|A_0|/2$. For a DFT taken from the first stored sample, the phases
include that sample’s coordinate. An FFT that first moves the sample at
$x=0$ to index 0 measures phase from that position, giving the same phase factors as the paired coefficients
in the formula above. A different FFT normalization changes their scale.

A noninteger number of cycles in the window can spread energy across bins
(spectral leakage), and the sample mean need not be zero. Frequencies above
half a cycle per sample alias. Set both **Center** and **Initial Phase** to
zero. At integer positions, a sine at $7/8$ cycle per sample then gives the
**negative** of a sine at $1/8$ cycle per sample with the same amplitude.

At DC or an even-length array's Nyquist frequency, the positive and negative
frequency contributions coincide and must be combined. For center zero:

- Period 1 gives constant samples $A_0\sin\phi_0$.
- Period 2 gives alternating samples $(-1)^n A_0\sin\phi_0$.
- With phase zero, both sequences are zero apart from floating-point roundoff,
  even though the continuous sine is nonzero between the sample positions.

The continuous RMS formula therefore need not describe these sampled arrays,
or a noncoherent finite window. Extremely large phase arguments also lose
floating-point accuracy; the formulas describe the mathematical target.

## Uses

Sines model harmonic oscillation and provide real Fourier basis functions.
They are useful for demonstrating phase shifts, interference, sampling,
aliasing, spectral leakage and the imaginary part of a complex exponential.
<!-- /shared -->

## How to check the calculation

The [sine generator](../src/signals/generators/waves.js) uses the [sinusoid phase calculation](../src/signals/generators/sinusoidParameters.js).
Check the shift directly by comparing the right column at position 0
with the left at position 2, then the right at 2 with the left at 4.
The [finite transform](fft.md) of these 16 samples resolves two
full cycles. Changing the record length to 15 leaves a fraction of a
cycle at the end and spreads the spectrum across bins.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=sine) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:sine). Equations last checked by GPT-6.3 Astra Max on 2026-12-27. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
