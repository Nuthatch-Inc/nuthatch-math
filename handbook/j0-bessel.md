# J₀ Bessel Function (2D)

<!-- Generated from Chirplet article metadata -->

## Summary

Circularly symmetric Bessel function of first kind, order zero. Fourier transform of ring delta.

```math
J_0(2\pi \rho_0 r) = \frac{1}{2\pi}\int_0^{2\pi} \cos(2\pi \rho_0 r \cos\theta)\,d\theta
```

## Parameters

- **Radial Frequency** ($\rho_0$) — Radial spatial frequency in cycles per pixel
- **Amplitude** ($A_0$) — Signed center value
- **Center X** ($x_0$) — Horizontal center position
- **Center Y** ($y_0$) — Vertical center position

## Properties

- Circularly symmetric
- $J_0(0) = 1$
- Oscillates with decaying amplitude
- Zeros near $r = 0.383, 0.879, 1.377, ...$ (for $\rho_0=1$)
- Fourier partner of ring delta

---

<!-- End generated reference -->

<!-- shared:example -->
## Where does a circular average of plane waves first change sign?

Superpose unit-amplitude plane waves equally over all directions
and divide by the total angular measure. Choose a radial frequency
of $1/8$ cycle per pixel. Take a horizontal cut from the origin.

| x | y | Amplitude |
| --- | --- | --- |
| 0 | 0 | 1.000000 |
| 1 | 0 | 0.851632 |
| 2 | 0 | 0.472001 |
| 3 | 0 | 0.025495 |
| 4 | 0 | -0.304242 |

At radius $r$ the Bessel argument is $\pi r/4$. The first zero
of $J_0$ is near 2.40483, so the crossing occurs at $r\approx3.062$
pixels, between samples 3 and 4. An independent check is to average
$\cos[(\pi r/4)\cos\theta]$ at 128 equally spaced angles around the
circle. The angular average also retains the sign of each lobe.
<!-- /shared -->

## Run the example

The centered grid has its origin at row 8, column 8. Rows count down
from the top and positive $y$ points up. Both indices start at zero.

```js
import { generate2D } from '@nuthatch/math/generate2d'

const { real } = generate2D({
  type: 'j0-bessel', rows: 16, cols: 16,
  params: { radialFrequency: 1 / 8 }
})
const points = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]]
console.table(points.map(([x, y]) => {
  const i = (8 - y) * 16 + 8 + x
  return { x, y, Amplitude: real[i] }
}))
```

<!-- shared:definition -->
## Definition

The $J_0$ Bessel function of the first kind appears naturally in circularly symmetric Fourier analysis.

$$
J_0(2\pi\rho_0 r)
$$

It can be defined as the angular average of a cosine.

```math
J_0(z) = \frac{1}{2\pi}\int_0^{2\pi} \cos(z\cos\theta)\,d\theta = \frac{1}{2\pi}\int_0^{2\pi} e^{\mathrm{i} z\cos\theta}\,d\theta
```

## Physical Interpretation

The generator evaluates $A_0J_0(2\pi\rho_0r)$ with
$r=\sqrt{(x-x_0)^2+(y-y_0)^2}$. The normalized formulas below use unit
amplitude and center zero.

$J_0(2\pi\rho_0 r)$ is the result of **superposing 2D sinusoids** of radial frequency $\rho_0$ pointing in **all directions**.

```math
\frac{1}{2\pi}\int_0^{2\pi} \cos[2\pi\rho_0(x\cos\psi + y\sin\psi)]\,d\psi = J_0(2\pi\rho_0 r)
```

Each sinusoid has the same frequency but different orientation $\psi$. Their average is circularly symmetric.
<!-- /shared -->

<!-- shared:spectrum -->
## Fourier Transform Pair

```math
\mathcal{F}\left\{\frac{\delta(r - r_0)}{2\pi r_0}\right\} = J_0(2\pi r_0 \rho)
```

This is a continuous transform of an **ideal unit-weight ring**, with $r_0\gt0$.
The Ring Delta generator renders an unnormalized finite-thickness annulus.
Its FFT is not exactly this $J_0$ function. Radius/thickness normalization and
the thin-ring limit are explained on that page. The corresponding ideal
transform of $J_0(2\pi\rho_0r)$ is a unit-weight spectral ring at $\rho_0\gt0$. For $\rho_0=0$, the function is constant and its transform is a delta at the origin.

## Zero Crossings

The first few positive zeros of $J_0(z)$ are listed below.

| Zero | $z$ value | For $\rho_0=1$: $r = z/(2\pi)$ |
| ---- | --------- | ------------------------------ |
| 1st  | 2.405     | 0.383                          |
| 2nd  | 5.520     | 0.879                          |
| 3rd  | 8.654     | 1.377                          |
| 4th  | 11.792    | 1.877                          |

For nonzero amplitude and positive radial frequency $\rho_0$, the first zero lies at
$r_1\approx 2.40483/(2\pi\rho_0)$.
<!-- /shared -->

<!-- shared:asymptote -->
## Asymptotic Behavior

For large positive arguments,

$$
J_0(z) \approx \sqrt{\frac{2}{\pi z}} \cos\left(z - \frac{\pi}{4}\right)
$$

The amplitude decays as $z^{-1/2}$ while oscillating.
<!-- /shared -->

See the [J₀ Bessel Function (2D) implementation](../src/signals/generators2d/polar.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=j0-bessel) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:j0-bessel). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-28.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
