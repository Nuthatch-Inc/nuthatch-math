# Constant

<!-- Generated from Chirplet article metadata -->

## Summary

A constant-valued function that represents a DC (direct current) signal across all $x$.

$$
A_0 \cdot 1[x]
$$

## Parameters

- **Amplitude** ($A_0$) — Constant value everywhere

## Properties

- Even function (symmetric)
- Support: all $x$ when $A_0 \ne 0$; empty when $A_0=0$
- Not absolutely integrable or finite-energy unless $A_0=0$
- Invariant under translation and non-degenerate scaling
- Fourier transform: delta function at $f = 0$ (DC component)
- Multiplicative identity: $f[x] \cdot 1[x] = f[x]$

---

<!-- End generated reference -->

<!-- shared:example -->
## Which Fourier coefficients can detect a constant offset?

Take four samples, each with value 3. Compute their discrete
Fourier transform with a divisor of $\sqrt{4}=2$. Bin 0 measures
the constant component, often called DC.

| Bin | Real | Imaginary |
| --- | --- | --- |
| 0 | 6.0000 | 0.0000 |
| 1 | 0.0000 | 0.0000 |
| 2 | 0.0000 | 0.0000 |
| 3 | 0.0000 | 0.0000 |

At bin 0 all four weights are 1. Dividing their weighted sum
by 2 gives $12/2=6$. At bin 2 the weights alternate between 1 and
$-1$, so they cancel. At bins 1 and 3 the weights point in four
equally spaced directions around a circle and also sum to zero.
<!-- /shared -->

## Calculate the spectrum

The signal and its spectrum both start at index 0. The first element of the returned spectrum therefore holds the DC coefficient.

```js
import { generate1D } from '@nuthatch/math/generate1d'
import { computeFFT1D } from '@nuthatch/math'

const signal = generate1D({
  type: 'constant', dimension: 4, zeroCentered: false,
  params: { amplitude: 3 }
})
const spectrum = computeFFT1D({
  real: signal.real, imag: signal.imag, zeroCentered: false
})
console.table([0, 1, 2, 3].map(k => ({
  Bin: k, Real: spectrum.real[k], Imaginary: spectrum.imag[k]
})))
```

<!-- shared:definition -->
## Standard Form

$$
1[x] = 1
$$

The unit constant equals 1 for all $x$.

## General Form

$$
A_0 \cdot 1[x] = A_0
$$

The general scaled version is simply $A_0$ everywhere.

$$
1\left[\frac{x - x_0}{b_0}\right] = 1[x] \quad\text{for } b_0 \ne 0
$$

The constant function is **invariant** under translation ($x_0$) and scaling ($b_0$)—parameters have no effect because the function has the same value everywhere.

## Key Properties

For nonzero $A_0$, the constant has **infinite support**: it is nonzero everywhere.
Its whole-line integral diverges to positive or negative infinity according to
the sign of $A_0$, and its energy integral is infinite. When $A_0=0$, support is
empty and both area and energy are zero. Every real constant is even.

Unlike most functions, the constant contains **no frequency content except at DC** (zero frequency). This makes it the simplest possible "signal"—one that never varies in space or time.
<!-- /shared -->

<!-- shared:fourier -->
## Fourier Transform

The constant and Dirac delta function form one of the most fundamental Fourier transform pairs:

```math
\mathcal{F}\{A_0 \cdot 1[x]\} = A_0 \cdot \delta[\xi]
```

This uses the Fourier kernel $e^{-2\pi\mathrm{i}\xi x}$ and is an identity of
distributions, not an ordinary convergent integral for a nonzero constant.
The coefficient $A_0$ scales the delta at DC. A constant has no other frequencies.
<!-- /shared -->

<!-- shared:samples -->
For $N$ samples and an unnormalized forward DFT, $X[0]=N A_0$ and every other
bin is zero, up to floating-point rounding. Dividing the transform by $N$ gives
$A_0$ at DC; dividing by $\sqrt N$ gives $\sqrt N A_0$. A centered spectrum moves
the DC bin to the center without changing its value. The finite array describes
one period; treating it as a finite pulse extended by zero gives a different,
broader continuous spectrum.

## Applications

- **DC component**: Represents the constant (average) value in signal decomposition
- **Bias and offset**: Adds baseline levels to other signals
- **Amplitude scaling**: Multiplying by $A_0$ scales any function by that constant factor
- **Signal construction**: Combine with time-varying signals to create biased waveforms (e.g., $A_0 + A_1 \cos[2\pi \xi_0 x]$)
<!-- /shared -->

## How to check the calculation

The [constant generator](../src/signals/generators/kernels.js) fills the real channel. The
[Fourier calculation](../src/fourier.js) uses unitary normalization
by default. Squaring and summing the input gives $4\cdot3^2=36$.
In the output only $6^2$ contributes, giving the same energy.
Using a different FFT divisor changes that energy comparison.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=constant) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:constant). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
