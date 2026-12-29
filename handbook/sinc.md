# Sinc

<!-- Generated from Chirplet article metadata -->

## Summary

Chirplet supports the normalized sinc function $\sin(\pi u)/(\pi u)$ and the unnormalized form $\sin(u)/u$. Both have value 1 at the origin, but their zeros are spaced differently and their bandwidths differ.

$$
f(x)=A_0\frac{\sin(cu)}{cu},\quad u=\frac{x-x_0}{b_0},\quad c=\pi\text{ or }1
$$

## Parameters

- **Form** ($c$) — Normalized uses sin(πu)/(πu); unnormalized uses sin(u)/u. Your choice is remembered for new sinc-family signals. Existing signals retain their own convention.
- **Amplitude** ($A_0$) — Signed value at the center. Negative amplitude reverses the signal; zero produces the zero signal.
- **Center** ($x_0$) — Location of the center of the main lobe, in sample-coordinate units.
- **Width** ($b_0$) — Horizontal scale, not the full main-lobe width. First zeros are b₀ from the center for normalized sinc and πb₀ for unnormalized sinc. The width handle marks x₀+b₀ in either mode.

## Properties

- Value at the center: $f(x_0)=A_0$, using the continuous limit.
- For nonzero amplitude, normalized first zeros: $x_0\pm|b_0|$; unnormalized: $x_0\pm\pi|b_0|$.
- Symmetric about $x_0$, with alternating positive and negative sidelobes.
- For nonzero amplitude, infinite support with a decaying $1/|x-x_0|$ envelope; the signal still has exact zero crossings.
- Ideal continuous Fourier partner: a rectangle with translation phase. A finite sampled FFT is only an approximation to that pair.

---

<!-- End generated reference -->

<!-- shared:example -->
## Where is the first zero in each sinc convention?

Use amplitude 1, center 0 and width 2. The normalized sinc has
sine argument $\pi x/2$. The unnormalized sinc has argument $x/2$.
Both start at 1. Compare the first few samples to the right.

| Position | Normalized | Unnormalized |
| --- | --- | --- |
| 0 | 1.000000 | 1.000000 |
| 1 | 0.636620 | 0.958851 |
| 2 | 0.000000 | 0.841471 |
| 3 | -0.212207 | 0.664997 |
| 4 | 0.000000 | 0.454649 |
| 6 | 0.000000 | 0.047040 |
| 7 | -0.090946 | -0.100224 |

Each sine first vanishes after the center when its argument
reaches $\pi$. This happens at $x=2$ for the normalized form and
at $x=2\pi\approx6.2832$ for the unnormalized form. The latter
changes sign between samples 6 and 7. A missing zero in a table
of sampled values can simply mean the crossing lies between rows.
<!-- /shared -->

## Calculate the samples

The origin lies at array index 8. The parameter `width` divides the coordinate before the sine argument is formed.

```js
import { generate1D } from '@nuthatch/math/generate1d'

function profile(convention) {
  return generate1D({
    type: 'sinc', dimension: 16,
    params: { amplitude: 1, center: 0, width: 2, convention }
  }).real
}

const a = profile('normalized')
const b = profile('unnormalized')
console.table([0, 1, 2, 3, 4, 6, 7].map(x => ({
  Position: x, Normalized: a[8 + x], Unnormalized: b[8 + x]
})))
```

<!-- shared:forms -->
## Normalized and unnormalized arguments

```math
\operatorname{sinc}_{N}(u)=\frac{\sin(\pi u)}{\pi u}
\qquad\text{or}\qquad
\operatorname{sinc}_{U}(u)=\frac{\sin(u)}{u}.
```

Both are defined to equal **1 at $u=0$**. The apparent division by zero is a removable singularity: the limit is 1. “Normalized” here refers to the factor of $\pi$ in the argument, **not** to unit peak, unit energy, or the FFT's normalization setting. Both conventions have the same peak when given the same amplitude.

**Normalized is the initial default**, matching Roger Easton's Chapter 6, “SINC Function,” equation 6.28. This is the convention used in the imaging-science reference text. The unnormalized convention also appears in mathematics and physics. Neither is a different physical effect: $`\operatorname{sinc}_{U}(u)=\operatorname{sinc}_{N}(u/\pi)`$.
<!-- /shared -->

<!-- shared:width -->
## Amplitude, center and width

The function is $A_0\operatorname{sinc}((x-x_0)/b_0)$ using the chosen
convention. A negative $A_0$ points the central lobe downward. The width
parameter $b_0$ sets the horizontal scale.

| Property | Normalized | Unnormalized |
| --- | --- | --- |
| Value at the center | $A_0$ | $A_0$ |
| Noncentral zeros | $x_0+n b_0$ | $x_0+n\pi b_0$ |
| Full main-lobe width | $2\lvert b_0\rvert$ | $2\pi\lvert b_0\rvert$ |
| Signed area | $A_0\lvert b_0\rvert$ | $A_0\pi\lvert b_0\rvert$ |
| Ideal cutoff, cycles per coordinate unit | $1/(2\lvert b_0\rvert)$ | $1/(2\pi\lvert b_0\rvert)$ |

Here $n$ is any nonzero integer. Switching to unnormalized sinc with the same width makes the main lobe $\pi$ times wider. To preserve the exact shape when switching from normalized to unnormalized, divide $b_0$ by $\pi$. The generator keeps the supplied width unless you change it.
<!-- /shared -->

<!-- shared:fourier -->
For nonzero amplitude the function has infinite support, alternating sidelobes and exact zero crossings. Its envelope decays as $1/|x-x_0|$; it does not become identically zero outside a finite interval. Its signed area is an **improper integral**, not an absolutely convergent integral. Its energy integral is finite.

## Continuous Fourier pair

Use frequency $\nu$ in **cycles per coordinate unit**, with

```math
F(\nu)=\int_{-\infty}^{\infty} f(x)e^{-\mathrm{i} 2\pi\nu x}\,dx.
```

For normalized sinc,

```math
F_N(\nu)=A_0|b_0|\,\operatorname{RECT}(b_0\nu)\,e^{-\mathrm{i} 2\pi\nu x_0}.
```

For unnormalized sinc,

```math
F_U(\nu)=A_0\pi|b_0|\,\operatorname{RECT}(\pi b_0\nu)\,e^{-\mathrm{i} 2\pi\nu x_0}.
```

Here $\operatorname{RECT}(v)$ is 1 for $|v|<1/2$, 0 for $|v|>1/2$, and conventionally 1/2 at the boundaries. The exponential is the **translation phase**: moving the sinc changes the spectrum's phase, not its magnitude. This Fourier integral is understood in the usual improper/mean-square sense for sinc.

A sinc is the continuous impulse response of an ideal lowpass filter. Its passband gain equals its signed area: use $A_0=1/|b_0|$ for normalized sinc or $A_0=1/(\pi|b_0|)$ for unnormalized sinc to obtain unit passband gain.

Sinc interpolation reconstructs a suitably bandlimited signal from all of its exact samples under the sampling theorem's conditions. The signal being reconstructed does **not** need to have a rectangular spectrum; the ideal reconstruction filter has that response.
<!-- /shared -->

<!-- shared:imaging -->
## Imaging-science interpretation

The Fourier transform of a uniformly illuminated rectangular aperture has a sinc **field amplitude** in its corresponding dimension. For intensity, take the magnitude squared; a negative field sidelobe does not mean negative optical intensity. For a separable rectangular aperture, the 2D field is a product of the two 1D factors. A radial sinc is a different function; circular-aperture diffraction involves the Bessel-based sombrero function.
<!-- /shared -->

## How to check the calculation

The [sinc generator](../src/signals/generators/kernels.js) uses a [kernel with a defined value at zero](../src/signals/sincKernel.js).
As a scale check, set the unnormalized width to $2/\pi$.
The sine arguments and both columns should then agree up to rounding.
Changing the convention alone leaves the numerical width unchanged.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=sinc) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:sinc). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
