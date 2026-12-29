# Atmospheric Turbulence

<!-- Generated from Chirplet article metadata -->

## Summary

Random phase screen with Kolmogorov or von Kármán statistics, modelling the wavefront distortion that limits ground-based imaging.

```math
W_\phi(f) = \frac{0.023\, r_0^{-5/3}}{\left(f^2 + f_0^2\right)^{11/6}}
```

## Parameters

- **Fried Parameter** ($r_0$) — Coherence length in metres; smaller r₀ means stronger turbulence.
- **Outer Scale** ($L_0$) — Characteristic size of the largest turbulent eddies in metres. Only the von Kármán model uses this scale.
- **Pixel Pitch** ($\Delta x$) — Physical sample spacing in metres, setting the frequency grid.
- **Model** ($M$) — Spectrum model: Kolmogorov or von Kármán (finite outer scale).
- **Seed** ($s$) — Random seed for reproducible screens.

---

<!-- End generated reference -->

<!-- shared:example -->
## How does the Fried parameter change the strength of a phase screen?

The Fried parameter $r_0$ measures atmospheric coherence length.
Keep the seed, grid, pixel pitch and outer scale fixed. Compare the
root mean square (RMS) phase of each simulated screen with the RMS at
$r_0=0.1$ m. The RMS is the square root of the average squared phase.

| Metres | Mean | Ratio |
| --- | --- | --- |
| 0.050000 | 0.000000 | 1.781797 |
| 0.100000 | 0.000000 | 1.000000 |
| 0.200000 | 0.000000 | 0.561231 |

The power spectrum scales as $r_0^{-5/3}$. The amplitudes of the
Fourier coefficients therefore scale as $r_0^{-5/6}$. Doubling $r_0$
multiplies every phase sample and its RMS by about 0.5612. The
zero-frequency coefficient vanishes, so each mean is zero up to
rounding. Comparing different seeds would also change the particular
draw of random coefficients.
<!-- /shared -->

## Run the example

The [spectral weights](../src/signals/generators2d/optics/turbulenceSpectrum.js)
use the von Kármán model by default. This check compares relative strength
on a small periodic screen. It cannot establish absolute calibration.

```js
import { generate2D } from '@nuthatch/math/generate2d'

function screen(friedParameter) {
  const { real } = generate2D({
    type: 'turbulence', rows: 8, cols: 16,
    params: { friedParameter, seed: 23, outerScale: 25, pixelPitch: 0.01 }
  })
  const mean = real.reduce((s, a) => s + a, 0) / real.length
  const rms = Math.sqrt(real.reduce((s, a) => s + a * a, 0) / real.length)
  return { mean, rms }
}

const baseline = screen(0.1)
console.table([0.05, 0.1, 0.2].map(Metres => {
  const { mean, rms } = Metres === 0.1 ? baseline : screen(Metres)
  return { Metres, Mean: mean, Ratio: rms / baseline.rms }
}))
```

<!-- shared:definition -->
## Formula

The two-dimensional phase power spectral density for the von Kármán model is

```math
W_\phi(f) = \frac{0.023\,r_0^{-5/3}}{(f^2 + f_0^2)^{11/6}}, \qquad f = \sqrt{f_x^2+f_y^2}, \quad f_0 = 1/L_0.
```

Here $f_x$ and $f_y$ are spatial frequencies in **cycles per metre**. The
coefficient 0.023 belongs to this convention. Substituting angular wave numbers
requires changing the coefficient and integration measure as well. The
Kolmogorov model sets $f_0=0$, giving $`W_\phi(f)=0.023\,r_0^{-5/3}f^{-11/3}`$.
This spectrum describes two-dimensional phase variations after propagation
through the turbulent atmosphere. The refractive index itself varies in three
spatial dimensions.

For array indices $p=0,\ldots,N_x-1$ and $q=0,\ldots,N_y-1$, the sampled screen is

```math
\phi[p,q]=\operatorname{Re}\sum_{(k,l)\ne(0,0)}
\sqrt{W_\phi(f_{kl})\,\Delta f_x\Delta f_y}
(a_{kl}+\mathrm{i} b_{kl})
e^{2\pi\mathrm{i}(kp/N_x+lq/N_y)}.
```

Here $k,l$ index the natural-order DFT bins. Their physical frequencies are the
wrapped signed bin indices multiplied by $\Delta f_x,\Delta f_y$. Each
$a_{kl}$ and $b_{kl}$ is an independent standard normal random variable with
variance one. The real part is taken after the sum. There is no extra
$1/\sqrt{2}$ factor. The indices refer to array positions.

Each complex Gaussian Fourier coefficient is weighted by
$`\sqrt{W_\phi(f)\,\Delta f_x\Delta f_y}`$, where
$\Delta f_x=1/(N_x\Delta x)$ and $\Delta f_y=1/(N_y\Delta x)$.
The real part of the unnormalized inverse Fourier sum gives the phase screen
in radians. The zero-frequency coefficient is removed, giving zero mean up to numerical roundoff, including for von Kármán.
This follows the finite-screen normalization used by
[AOtools](https://aotools.readthedocs.io/en/latest/_modules/aotools/turbulence/phasescreen.html).

The implementation has no inner-scale cutoff or added subharmonics. Its finite,
periodic grid omits frequencies below the grid spacing and above Nyquist.
The expected variance is the sum of $`W_\phi(f_{kl})\,\Delta f_x\Delta f_y`$
over the nonzero frequency bins. Individual screens vary. In particular, a small screen
does not reproduce all large-scale tilt or the full infinite-screen structure
function. To apply the returned phase $\phi$ to a complex pupil, multiply the
pupil by $e^{\mathrm{i}\phi}$.

## Parameters and sampling

All three physical lengths must be finite and positive. The outer scale affects
only the von Kármán model. The seed is an integer from 0 through 4,294,967,295
inclusive. Identical dimensions and parameters reproduce the same
screen. Doubling $r_0$ multiplies its phase by $2^{-5/6}$. Scaling the pixel pitch,
$r_0$ and $L_0$ by the same factor leaves the sampled screen unchanged.

Each dimension must be a positive power of two, with at most 16,777,216 total
samples. Working memory sets this limit. Generating
the largest allowed screen can still require substantial memory. A one-sample
screen contains only the removed DC coefficient and is therefore zero.
The displayed range uses the extrema of the current realization. A Gaussian
random field has no fixed finite bound across every possible realization.
Unrepresentable numerical values are unsupported, and very small values may
underflow to zero.

$r_0$ depends on wavelength. Supply its value for the wavelength used in the
rest of your optical model. This generator does not convert it between wavelengths.
<!-- /shared -->

See the [Atmospheric Turbulence implementation](../src/signals/generators2d/optics/opticsGenerators.js) and the [2D generator guide](../GENERATORS_2D.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=turbulence) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal2d:turbulence). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
