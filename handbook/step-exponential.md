# Step Exponential

<!-- Generated from Chirplet article metadata -->

## Summary

A decaying exponential function multiplied by a Heaviside step function; models energy dissipation and dynamic systems.

$$
A_0 \cdot \exp\left[-\frac{x - x_0}{b_0}\right] \cdot \mathrm{STEP}\left[x - x_0\right],\qquad b_0\gt0
$$

## Parameters

- **Amplitude** ($A_0$) — Right-hand limiting amplitude; the exact transition sample is half this value
- **Center** ($x_0$) — Position of the step transition and exponential decay onset
- **Decay Length** ($b_0$) — Positive decay length: distance over which the right-hand exponential falls by a factor of e

## Properties

- Zero for $x \lt x_0$
- Value $A_0/2$ at $x=x_0$; exponential decay for $x\gt x_0$
- The signed area is $A_0b_0$.
- For nonzero amplitude the support is $[x_0,\infty)$ and the magnitude decreases for $x\gt x_0$.

---

<!-- End generated reference -->

<!-- shared:example -->
## Why does the sample after the onset rise before the decay continues?

Take a step exponential with onset at 3, amplitude 2 and decay
length 4. The underlying exponential starts at 2. The step multiplies
it by zero before the onset, by one half at the onset and by one
afterward.

| Position | Value |
| --- | --- |
| 2 | 0.000000 |
| 3 | 1.000000 |
| 4 | 1.557602 |
| 5 | 1.213061 |
| 7 | 0.735759 |

The onset sample equals 1. One sample later the exponential alone
sets the value, $2e^{-1/4}\approx1.558$. From then on each step to
the right multiplies the value by $e^{-1/4}$. At $x=7$ one full
decay length has passed and the value is $2/e$. If the onset falls
between samples, no sample has to equal half the initial amplitude.
<!-- /shared -->

## Calculate the samples

With `zeroCentered: false`, the 16 sample positions run from 0 to 15. Each position equals its array index.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'stepExponential', dimension: 16, zeroCentered: false,
  params: { amplitude: 2, center: 3, width: 4 }
})

console.table([2, 3, 4, 5, 7].map(x => ({
  Position: x, 'Value': real[x]
})))
```

## The unit step exponential

<!-- shared:definition -->
A step exponential models a response that starts abruptly and then decays.
Its integral over the whole line is finite.

Easton's Chapter 6, equations 6.16–6.17, uses $e^{-x}\mathrm{STEP}[x]$:
the value at zero is $1/2$, the value at one is $e^{-1}$, and the continuous
area is one. The scaled form adds amplitude, translation and a positive decay length.

## General Form

$$
A_0 \cdot \exp\left[-\frac{x - x_0}{b_0}\right] \cdot \mathrm{STEP}\left[x - x_0\right],\qquad b_0\gt0
$$

Here $x_0$ is the onset position and $A_0$ is the limiting amplitude
as $x$ approaches the onset from the right. The decay length $b_0$
determines how far the signal extends before it falls to a given
fraction of its initial magnitude.

Amplitude and center must be finite. The decay length must be positive and finite. A negative value would make the exponential grow to the right. Zero leaves the quotient undefined.

## Key Properties

The step exponential is **zero for $x \lt x_0$**, equals **$A_0/2$ at $x=x_0$**,
and follows the exponential for $x\gt x_0$. The half-height sample follows
the STEP midpoint convention. Beyond the transition, positive amplitudes
decrease toward zero and negative amplitudes increase toward zero.

The **decay length** $b_0$ controls how fast the exponential decays. At distance $b_0$ from the transition, the function reaches $e^{-1} \approx 0.368$ of its initial amplitude. Larger $b_0$ values produce slower decay.
<!-- /shared -->

<!-- shared:area -->
The **area** is finite and equals exactly $A_0 b_0$:
$$\int_{x_0}^{\infty} A_0 e^{-(x-x_0)/b_0} dx = A_0 b_0$$

This is signed area, not signal energy. The continuous squared-magnitude energy
is $A_0^2 b_0/2$. Changing one isolated midpoint value affects sampled results
but neither continuous integral.
<!-- /shared -->

<!-- shared:fourier -->
## Fourier Transform

At center zero, the continuous Fourier transform is a one-pole complex response:

```math
\mathcal{F}\left\{A_0 \cdot e^{-x/b_0} \cdot \text{STEP}[x]\right\} = \frac{A_0 b_0}{1 + 2\pi \mathrm{i} b_0 \xi}
```

Separating into real and imaginary parts:

$$= A_0 b_0 \cdot \frac{1 - 2\pi \mathrm{i} b_0 \xi}{1 + 4\pi^2 b_0^2 \xi^2}$$

At center zero its real part has a Lorentzian profile; its imaginary part is
odd in frequency. For a shifted onset, multiply the whole spectrum by
$e^{-2\pi\mathrm{i} x_0\xi}$. It remains **Hermitian** (conjugate symmetric),
as expected for a real signal. The magnitude is
$|A_0|b_0/\sqrt{1+(2\pi b_0\xi)^2}$ and falls as $1/|\xi|$.
Frequencies use cycles per coordinate unit; finite sampled FFTs also need the
appropriate spacing and normalization factors.

## Finite sampled signals

An FFT acts on the finite array, including the half-height sample when the
transition lies on the grid. It is not exactly the continuous one-pole response.
For $N$ samples at $x=x_0+n\Delta x$, $n=0,\ldots,N-1$, put
$q=e^{-\Delta x/b_0}$. The unscaled sum, or unnormalized FFT's DC value, is

$$
\sum_{n=0}^{N-1}f(x_0+n\Delta x)
=A_0\left[\frac12+\frac{q(1-q^{N-1})}{1-q}\right].
$$

Multiplying by $\Delta x$ gives an area approximation, approaching $A_0b_0$
as the grid becomes finer and the retained decay becomes long enough. For a
very narrow decay, the grid may show only the midpoint; that is undersampling,
not a unit-area impulse. Far into the tail, floating-point values may underflow
to zero even though the ideal exponential remains nonzero.
<!-- /shared -->

<!-- shared:applications -->
## Applications

- **Transient response**: Systems responding to sudden impulses that then decay
- **RC circuits**: Capacitor charging/discharging behavior
- **Damped oscillators**: Envelope of decaying oscillations
- **Probability**: Exponential distribution probability density function
- **Signal processing**: Time-windowing for transient signals
- **Physics**: Radioactive decay, temperature decay, momentum dissipation

## Special Cases

- When $x_0 = 0$ and $A_0 = 1/b_0$: Normalized exponential probability density
- As $b_0 \to 0^+$ with fixed $A_0$: the area tends to zero. To approach a
  unit-area Dirac impulse in the continuous distributional sense, use $A_0=1/b_0$.
- As $b_0 \to \infty$: Decay becomes slower, approaching a constant step function
<!-- /shared -->

## How to check the calculation

The [step exponential generator](../src/signals/generators/piecewise.js) takes a [positive decay length](../src/signals/generators/stepExponentialParameters.js).
Use the generator name *stepExponential*. Check the ratio of positions
5 and 4 against $e^{-1/4}$. The ratio of positions 4 and 3 is twice
as large because the midpoint convention affects the denominator.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=step-exponential) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:stepExponential). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
