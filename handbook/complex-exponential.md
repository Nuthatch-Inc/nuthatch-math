# Complex Exponential (Sinusoid)

<!-- Generated from Chirplet article metadata -->

## Summary

A rotating complex phasor with constant magnitude and linear phase progression; a Fourier basis function.

$$
A_0 e^{\mathrm{i}\left[\frac{2\pi}{X_0}(x-x_0)+\phi_0\right]}
$$

## Parameters

- **Amplitude** ($A_0$) — Signed real amplitude; the phasor radius is |A₀|
- **Center** ($x_0$) — Horizontal reference position; the phase parameter is specified here
- **Period** ($X_0$) — Distance for one complete rotation; frequency is its reciprocal
- **Initial Phase** ($\phi_0$) — Phase offset at the center, stored in radians; negative amplitude adds a half-turn

## Properties

- Constant magnitude $|f(x)|=|A_0|$; unit magnitude only when $|A_0|=1$.
- Phase progression has slope $2\pi/X_0$ radians per coordinate unit.
- Real part $A_0\cos\Phi$ and imaginary part $A_0\sin\Phi$ are in quadrature.
- Mean-squared magnitude $A_0^2$; RMS magnitude $|A_0|$.
- A nonzero complex exponential with a whole number of cycles in the record occupies one DFT bin.

---

<!-- End generated reference -->

<!-- shared:example -->
## What stays constant as a complex sinusoid rotates?

Use amplitude 2, period 8, center 0 and zero initial phase.
Draw a point with its real part measured to the right and its imaginary
part measured upward. Follow one turn of this point around the origin.

| Position | Real | Imaginary |
| --- | --- | --- |
| 0 | 2.000000 | 0.000000 |
| 1 | 1.414214 | 1.414214 |
| 2 | 0.000000 | 2.000000 |
| 4 | -2.000000 | 0.000000 |
| 6 | 0.000000 | -2.000000 |
| 8 | 2.000000 | 0.000000 |

The angle advances by $\pi/4$ per sample. At position 1 both
coordinates are $\sqrt{2}$, so the distance from the origin is
$\sqrt{2+2}=2$. Each step of two samples turns the point a quarter
turn counterclockwise. At position 8 it has returned to its starting
point. Its distance from the origin remained 2 throughout.
<!-- /shared -->

## Calculate the samples

With `zeroCentered: false`, the 16 sample positions run from 0 to 15. Each position equals its array index. The parameter `width` gives the period in samples. The initial phase is in radians.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real, imag } = generate1D({
  type: 'complex-exponential', dimension: 16, zeroCentered: false,
  params: { amplitude: 2, center: 0, width: 8, phase: 0 }
})

console.table([0, 1, 2, 4, 6, 8].map(x => ({
  Position: x, 'Real': real[x], 'Imaginary': imag[x]
})))
```

## The rotating phasor

<!-- shared:definition -->
Easton's Chapter 6, equation 6.146, gives the complex linear-phase sinusoid:
$e^{\pm2\pi\mathrm{i}\xi_0x}=\cos(2\pi\xi_0x)\pm\mathrm{i}\sin(2\pi\xi_0x)$.
The general form includes amplitude, translation and initial phase:

$$
f(x)=A_0 e^{\mathrm{i}\Phi(x)},\qquad
\Phi(x)=\frac{2\pi}{X_0}(x-x_0)+\phi_0.
$$

By Euler's identity,

$$
f(x)=A_0\cos\Phi(x)+\mathrm{i} A_0\sin\Phi(x).
$$

**Amplitude** is a signed real number. The phasor radius is $|A_0|$, not
$A_0$ when the amplitude is negative. Reversing the amplitude adds a half-turn
($\pi$ radians) without changing the radius. Zero amplitude gives zero in both
channels; its phase is undefined.
<!-- /shared -->

<!-- shared:phase -->
## Phase, translation and conjugation

The effective phase at coordinate zero is $\beta=\phi_0-2\pi x_0/X_0$.
Increasing phase by $\phi$ has the same effect as moving the center left by
$\phi X_0/(2\pi)$.

For positive amplitude, the unwrapped phase is $\Phi(x)$. For negative
amplitude it is $\Phi(x)+\pi$, up to an integer multiple of $2\pi$.
A wrapped phase plot jumps by $2\pi$ at its branch boundary; the complex
signal itself remains continuous. Finite samples cannot uniquely determine
how many rotations occurred between samples when the signal is undersampled.

Conjugation reverses the entire phase:

$$
\overline{f(x)}=A_0e^{-\mathrm{i}\Phi(x)}.
$$

It leaves the real channel unchanged and negates the imaginary channel.
In the parameters this corresponds to reversing both the period sign and
initial phase while retaining the same center and real amplitude.
<!-- /shared -->

<!-- shared:spectrum -->
## Magnitude, mean and energy

At every position, $|f(x)|^2=A_0^2$. The continuous mean over a complete period
is zero in both channels. The mean-squared magnitude is $A_0^2$, and the RMS
magnitude is $|A_0|$. Each separate sine/cosine channel contributes $A_0^2/2$
over a complete period.

A nonzero infinite complex exponential has infinite total energy, and its
ordinary whole-line integral does not converge. Its Fourier transform is
understood as a distribution, rather than an ordinary absolutely convergent
integral.

## Continuous Fourier transform

With the convention $`\widehat f(\xi)=\int f(x)e^{-2\pi\mathrm{i}\xi x}\,dx`$,

$$
\widehat f(\xi)=A_0e^{\mathrm{i}\beta}\delta(\xi-\xi_0),\qquad
\xi_0=1/X_0,\quad \beta=\phi_0-2\pi\xi_0x_0.
$$

There is **one frequency**, with a complex coefficient carrying amplitude and
phase. A negative period places the impulse at negative frequency. A negative
amplitude changes its coefficient, not its frequency. Real sine and cosine
instead combine exponentials at positive and negative frequencies:

$$
\cos\Phi=\tfrac12(e^{\mathrm{i}\Phi}+e^{-\mathrm{i}\Phi}),\qquad
\sin\Phi=\frac{e^{\mathrm{i}\Phi}-e^{-\mathrm{i}\Phi}}{2\mathrm{i}}.
$$

## Finite samples and FFTs

Suppose $A_0\ne0$ and $N$ unit-spaced samples contain exactly $k$ cycles,
where $k$ is a nonzero integer. Then $X_0=N/k$. Let the first coordinate
be $x_{\mathrm{first}}$. If the DFT takes the first
stored sample as its origin, the unnormalized transform has
one nonzero bin, $k$ modulo $N$, with coefficient

$$
N A_0 e^{\mathrm{i}\beta_s},\qquad
\beta_s=\phi_0+2\pi(x_{\mathrm{first}}-x_0)/X_0.
$$
<!-- /shared -->

<!-- shared:sampling -->
Sampling identifies frequencies modulo one cycle per sample. For example,
two phasors at $7/8$ and $-1/8$ cycle per sample give the same values at
every integer position if they start at the same point at $x=0$.
For center zero, period 1 gives the constant sequence $A_0e^{\mathrm{i}\phi_0}$;
period 2 gives $(-1)^n A_0e^{\mathrm{i}\phi_0}$. Unlike a zero-phase real sine,
the full complex signal does not disappear at Nyquist. Its sampled magnitude
remains $|A_0|$, even in these special cases or a noncoherent window. The raw
sum of squared sample magnitudes is $NA_0^2$.

Floating-point arithmetic introduces small errors. Extremely large phases can
lose accuracy, and scales smaller than the numerical representation can resolve
are not reliable.
<!-- /shared -->

## How to check the calculation

The [complex exponential generator](../src/signals/generators/waves.js) calculates both components
from [one phase](../src/signals/generators/sinusoidParameters.js). Check the turn from
position 2 to 4 by multiplying the complex value by $\mathrm{i}$.
The result is $-2$. With a period of only two samples, the points
alternate between the ends of a diameter and no longer distinguish
the two directions of rotation.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=complex-exponential) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:complex-exponential). Equations last checked by GPT-6.3 Astra Max on 2026-12-26. Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
