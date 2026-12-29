# Fourier transform of a sampled signal

<!-- Generated from Chirplet article metadata -->

## Summary

Computes one complex Fourier coefficient for each frequency bin of a sampled signal.

```math
F[k] = \frac{1}{\sqrt{N}} \sum_{n=0}^{N-1} f[n]\,e^{-\mathrm{i} 2\pi kn/N}
```

## Parameters

- **Normalization** ($d$) — Divisor for the forward sum. None uses a divisor of 1.
- **Fourier Type** ($T$) — Display-only classroom preset for continuous or discrete input and spectrum plots

## Properties

- **Linearity**: $`\mathcal{F}\{af + bg\} = a\mathcal{F}\{f\} + b\mathcal{F}\{g\}`$.
- **Invertible**: $`\mathcal{F}^{-1}\{\mathcal{F}\{f\}\} = f`$ when using a reconstructing normalization pair.
- **Parseval's theorem**: $\sum|f[n]|^2 = \sum|F[k]|^2$ with the default unitary normalization.
- **Convolution theorem**: $`\mathcal{F}\{f * g\} = \sqrt{N} F \cdot G`$ for raw circular convolution with the default unitary transform.
- **Shift theorem**: $`\mathcal{F}\{f[n-n_0]\} = e^{-\mathrm{i}2\pi k n_0/N} F[k]`$.

---

<!-- End generated reference -->

<!-- shared:overview -->
The discrete Fourier transform (DFT) expresses a signal of $N$ samples
as a sum of complex sinusoids. A frequency bin measures the contribution
of one of those sinusoids. Bin 3, for example, represents three positive
cycles across a 16-sample window. A unit-amplitude complex sinusoid at
that frequency has a single nonzero coefficient. Its magnitude is 4 with
unitary normalization and 16 without scaling. Its angle gives the phase
of that sinusoid at sample zero.

A fast Fourier transform (FFT) is an efficient way to compute the DFT.
<!-- /shared -->

<!-- shared:definition -->
## Mathematical Definition

The unitary convention divides both sums by $\sqrt{N}$. Here $n$ is the
sample index and $k$ is the frequency bin. These equations put the origin
at the first entry of each array.

The forward transform measures the coefficients.

```math
F[k]=\frac{1}{\sqrt{N}}\sum_{n=0}^{N-1}f[n]\,e^{-\mathrm{i}2\pi kn/N}.
```

The inverse transform combines the coefficients to recover the samples.

```math
f[n]=\frac{1}{\sqrt{N}}\sum_{k=0}^{N-1}F[k]\,e^{+\mathrm{i}2\pi kn/N}.
```

A direct evaluation takes $O(N^2)$ operations for all bins. An FFT
reuses intermediate sums and takes $O(N\log N)$ operations.
<!-- /shared -->

<!-- shared:example -->
## Why four bins can have equal magnitudes

Take the four real samples $(4,2,1,-2)$ in order, starting at index 0.
Split them into two pairs by index. The even pair is $(4,1)$ and the
odd pair is $(2,-2)$. The two-point transform of each pair gives its
sum and difference before scaling.

![Even samples give 5 and 3. Odd samples give 0 and 4. Before normalization, bins 0 and 2 meet at (5, 0). Bins 1 and 3 lie at (3, −4) and (3, 4). All three positions are five units from the origin.](figures/fft-four-samples.svg)

Combine the sums by adding and subtracting. Both $5+0$ and $5-0$
give 5, so bins 0 and 2 coincide. For bin 1, rotate the odd difference
clockwise by a quarter turn. Adding it to the even difference gives
$3-4\mathrm{i}$. Subtracting it gives $3+4\mathrm{i}$ in bin 3.

This sum-and-difference pattern is called a **butterfly**. Reading
indices $0,2,1,3$ puts the first pairs together. Write the indices
in two binary digits and reverse each pair of digits to see why
this order is called **bit reversal**.

All four coefficients lie on the circle of radius 5 in the diagram.
Dividing both coordinates by $\sqrt{4}=2$ gives the unitary coefficients
in the table.

| Bin | Real | Imaginary | Magnitude |
| --- | --- | --- | --- |
| 0 | 2.5 | 0 | 2.5 |
| 1 | 1.5 | -2 | 2.5 |
| 2 | 2.5 | 0 | 2.5 |
| 3 | 1.5 | 2 | 2.5 |

The two off-axis bins are complex conjugates because the input is
real. As a check, the input energy is $4^2+2^2+1^2+(-2)^2=25$.
The output energy is also 25 because all four magnitudes are 2.5.
<!-- /shared -->

## Run the four-sample transform

```js
import { computeFFT1D } from '@nuthatch/math'

const { real, imag } = computeFFT1D({
  real: [4, 2, 1, -2], zeroCentered: false, normalization: 'rootN'
})
console.table(Array.from(real, (value, k) => ({
  Bin: k, Real: value, Imaginary: imag[k], Magnitude: Math.hypot(value, imag[k])
})))
```

<!-- shared:continuous -->
## Continuous Fourier Transform

The continuous transform integrates over position or time.

```math
F(\xi) = \int_{-\infty}^{\infty} f(x)\,e^{-\mathrm{i}2\pi\xi x}\,dx
```

With samples spaced $\Delta x\gt0$ apart, bin $k$ gives the frequency
$\xi_k=k/(N\Delta x)$. To approximate the integral there, multiply the
raw DFT by $\Delta x$, or the unitary DFT by $\Delta x\sqrt N$. If index
zero lies at physical position $x_0$, also multiply by
$e^{-\mathrm{i} 2\pi\xi_k x_0}$ to reference the phase to physical zero.
The approximation depends on the sampling interval and how much of the
signal the measured window contains.
<!-- /shared -->

<!-- shared:normalization -->
## Normalization Conventions

Let $d_f$ and $d_i$ be the divisors for the forward and inverse sums.
The signs of the exponents stay the same when the divisors change.
The result of applying both transforms is the input multiplied by
$N/(d_f d_i)$. Pair the divisors so that their product is $N$ to
recover the original signal up to rounding error.

| Forward divisor | Inverse divisor | Interpretation |
| --- | --- | --- |
| $\sqrt N$ | $\sqrt N$ | Each transform preserves the sum of squared magnitudes. |
| $1$ | $N$ | The forward transform returns the unscaled sum. |
| $N$ | $1$ | The zero-frequency coefficient is the mean of the input. |

Using a divisor of 1 twice returns $N$ times the input. Dividing by
$N$ twice returns the input divided by $N$. For one sample all three
choices agree.
<!-- /shared -->

<!-- shared:pairs -->
## Key Transform Pairs

The table gives unscaled forward sums for integer bin $k_0$ and
circular indices. For a unitary transform, divide the output by
$\sqrt{N}$. At zero frequency and at the Nyquist bin of an even-length
transform, the two impulses of a cosine coincide and add.

| Time Domain          | Frequency Domain                             |
| -------------------- | -------------------------------------------- |
| $\delta[n]$          | $1$ (constant)                               |
| $1$ (constant)       | $N \cdot \delta[k]$                          |
| $\cos(2\pi k_0 n/N)$ | $\frac{N}{2}(\delta[k-k_0] + \delta[k+k_0])$ |
| $e^{\mathrm{i}2\pi k_0 n/N}$  | $N \cdot \delta[k-k_0]$                      |

A continuous Gaussian transforms to a Gaussian. A finite sampled Gaussian
only approximates that pair when truncation and aliasing are small.

## Applications

A spectrum can reveal a tone in a noisy signal or show which frequencies
a filter attenuates. In compression, keeping only selected coefficients
gives an approximation of the original signal. For circular convolution,
you can multiply the spectra, apply the inverse transform and account for
the chosen normalization. Comparing the bins around a carrier frequency
can reveal modulation.

<!-- /shared -->

## How to check the implementation

The [JavaScript transform](../src/fourier.js) uses fft.js for the small
power-of-two example. The library also offers [KissFFT](../src/kissfft.js)
and a [WebGL transform](../src/fft/gpu-fft2d.js) for images. The
[implementation guide](../METHODS.md#track-the-code-that-does-the-work)
records the origins and checks for each path. The four-point table checks
the JavaScript transform. The [independent reference](../test/reference.js)
evaluates a direct sum.

See [Gaussian](gaussian.md) for a continuous transform pair and
[Hankel transform](hankel.md) for the Fourier transform of a radial field.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=fft) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-28, for readability by GPT-6.1 Terra High on 2026-12-28, for illustrations by GPT-6.3 Astra Max on 2026-12-28, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#operation1d:unary:fft). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-28. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
