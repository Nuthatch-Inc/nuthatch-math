# Sinc Squared

<!-- Generated from Chirplet article metadata -->

## Summary

Squared sinc profile with signed amplitude, smooth zeros and a triangular Fourier transform

$$
f(x)=A_0\left(\frac{\sin(cu)}{cu}\right)^2,\quad
u=\frac{x-x_0}{b_0},\quad c=\pi\text{ or }1
$$

## Parameters

- **Form** — Normalized includes π in the argument; unnormalized omits it. Shared remembered choice for newly created sinc-family functions; peak height is unchanged.
- **Amplitude** ($A_0$) — Signed value at the center; a negative amplitude inverts the profile
- **Center** ($x_0$) — Position of peak
- **Width** ($b_0$) — Scale; first-zero distance is |b₀| in normalized form and π|b₀| in unnormalized form

## Properties

- Non-negative for $A_0 \ge 0$; negative amplitude inverts the profile
- For nonzero amplitude in normalized form, zeros at $x = n|b_0| + x_0$ for nonzero integer $n$
- Normalized form main lobe width: $2|b_0|$
- Smooth at zeros (no cusps like $|\mathrm{SINC}|$)
- Normalized form area: $A_0 |b_0|$
- Amplitude envelope decays as $1/x^2$ (faster than sinc)

---

<!-- End generated reference -->

<!-- shared:example -->
## Where does the negative sidelobe go when you square a sinc?

Compare a normalized sinc with its square, both with amplitude
1, center 0 and width 2. The first positive zero is at 2.
Position 3 lies in the next lobe.

| Position | Field | Intensity |
| --- | --- | --- |
| 0 | 1.000000 | 1.000000 |
| 1 | 0.636620 | 0.405285 |
| 2 | 0.000000 | 0.000000 |
| 3 | -0.212207 | 0.045032 |
| 4 | 0.000000 | 0.000000 |
| 5 | 0.127324 | 0.016211 |

The field at 3 is $\sin(3\pi/2)/(3\pi/2)=-2/(3\pi)$.
Its square is $4/(9\pi^2)\approx0.0450$. Squaring raises the
negative lobe above zero and leaves both zeros in place. This is
how a real sinc field gives a nonnegative intensity pattern.
<!-- /shared -->

## Calculate the samples

Both profiles use the centered grid from $-8$ through 7, with zero at index 8.

```js
import { generate1D } from '@nuthatch/math/generate1d'

function profile(type) {
  return generate1D({
    type, dimension: 16,
    params: { amplitude: 1, center: 0, width: 2, convention: 'normalized' }
  }).real
}

const field = profile('sinc')
const intensity = profile('sinc-squared')
console.table([0, 1, 2, 3, 4, 5].map(x => ({
  Position: x, Field: field[8 + x], Intensity: intensity[8 + x]
})))
```

## Choosing the argument

<!-- shared:forms -->
Let $u=(x-x_0)/b_0$ for center $x_0$ and nonzero scale $b_0$.

| Form | Unit-amplitude profile | Value at $u=0$ |
| --- | --- | --- |
| Normalized (initial default) | $[\sin(\pi u)/(\pi u)]^2$ | 1 |
| Unnormalized | $[\sin(u)/u]^2$ | 1 |

The normalized form matches Easton's Chapter 6, “SINC² Function,” equations
6.35–6.36. In the unnormalized form, the first zeros are at
$x_0\pm\pi|b_0|$, the area is $A_0\pi|b_0|$, and the centered continuous
Fourier transform is $A_0\pi|b_0|\operatorname{TRI}(\pi b_0\xi)$.
Both forms multiply the squared profile by the signed amplitude $A_0$.
<!-- /shared -->

<!-- shared:definition -->
**The equations and numerical locations below use the normalized form.**

## Formula

$$
A_0 \cdot \mathrm{SINC}^{2}\left[\frac{x-x_0}{b_0}\right] = A_0 \left( \frac{\sin\left(\pi\frac{x-x_0}{b_0}\right)}{\pi\frac{x-x_0}{b_0}} \right)^{2}
$$

## Key Properties

The unit-amplitude SINC² profile is **non-negative**: squaring removes the
negative sidelobes. The generator then multiplies by $A_0$, so a negative amplitude
inverts the whole profile. This is $A_0\mathrm{SINC}^2$, not
$(A_0\mathrm{SINC})^2$. The zeros are smooth and quadratic; regular SINC
crosses through zero instead.

For positive amplitude the phase is zero wherever the profile is nonzero;
at an exact zero, phase is undefined. Negative amplitude gives phase $\pi$
where the profile is nonzero.

The SINC² amplitude envelope decays as $1/x^2$, compared with $1/|x|$ for
SINC. Its continuous signed **area** is $A_0 |b_0|$.

Like SINC, the function has **even symmetry** about its center, with **zeros at integer multiples** of $|b_0|$ away from the center. The main lobe spans from $x_0 - |b_0|$ to $x_0 + |b_0|$.
<!-- /shared -->

<!-- shared:fourier -->
## Fourier Transform

SINC² and the triangle function form a Fourier transform pair:

```math
\mathcal{F}\left\{A_0 \cdot \mathrm{SINC}^2\left[\frac{x}{b_0}\right]\right\} = A_0 |b_0| \cdot \mathrm{TRI}[b_0 \xi]
```

This follows from the convolution theorem: since $\mathrm{SINC}^2 = \mathrm{SINC} \cdot \mathrm{SINC}$, and the Fourier transform of a product is the convolution of transforms, we get $\mathrm{RECT} \ast \mathrm{RECT} = \mathrm{TRI}$.

This formula assumes center zero and frequencies in cycles per coordinate unit.
For center $x_0$, multiply the transform by
$e^{-2\pi\mathrm{i} x_0\xi}$. For positive amplitude and center zero the spectrum
is real and nonnegative. A shift generally makes it complex. At zero amplitude
the spectrum vanishes for any center. Finite sampled FFTs also depend on sample spacing,
truncation and normalization.

For the unnormalized form, replace the transform's scale $|b_0|$ by
$\pi|b_0|$ and its triangular argument $b_0\xi$ by $\pi b_0\xi$.
The normalized spectrum reaches zero at $|\xi|=1/|b_0|$; the unnormalized
spectrum reaches zero at $|\xi|=1/(\pi|b_0|)$. Both vanish beyond those limits.

These are continuous transform identities. A finite grid samples and truncates
the infinite tails. A narrow profile can fall between samples or be
undersampled; the FFT of that array need not be an exact triangle.
<!-- /shared -->

<!-- shared:applications -->
## Applications

- **Optical imaging**: Nonnegative-amplitude profiles describe intensity patterns
  from rectangular apertures. Negative amplitude is useful algebraically, but
  does not represent physical intensity.
- **Window function analysis**: Provides smoother spectral characteristics than SINC
- **Rectangular pulses**: Their squared Fourier magnitude has a SINC² profile.
  Their autocorrelation is triangular, not SINC².
<!-- /shared -->

## How to check the calculation

The [sinc-squared generator](../src/signals/generators/kernels.js) squares the unit
[sinc kernel](../src/signals/sincKernel.js) before applying amplitude.
If the field amplitude doubles, the physical intensity quadruples.
Use amplitude 4 for that intensity profile. Entering 2 in the
sinc-squared generator would only double the tabulated values.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=sinc-squared) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:sinc-squared). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
