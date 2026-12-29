# Shannon Wavelet

<!-- Generated from Chirplet article metadata -->

## Summary

Complex sinc envelope with a sinusoidal carrier and a rectangular continuous spectrum. Its real component has two symmetric frequency bands.

```math
A_0 \sqrt{B}\,\operatorname{sinc}\!\left(B\frac{x-x_0}{\sigma}\right)e^{\mathrm{i} 2\pi f_c (x-x_0)/\sigma}
```

## Parameters

- **Amplitude** ($A_0$) — Amplitude multiplier; the center value is $A_0\sqrt{B}$, not generally $A_0$.
- **Center** ($x_0$) — Position of the envelope center and zero carrier phase.
- **Scale** ($\sigma$) — Nonzero dilation scale. It changes both the envelope width and the carrier frequency.
- **Bandwidth** ($B$) — Positive bandwidth in the scaled coordinate. Larger B narrows the sinc envelope and raises its center value.
- **Center frequency** ($f_c$) — Carrier cycles per unit of the scaled coordinate; the frequency in x is f_c divided by the scale.

---

<!-- End generated reference -->

<!-- shared:example -->
## Can the real part vanish while the wavelet is still nonzero?

Use amplitude 2, center 0, scale 1, bandwidth $B=1/4$ and
carrier frequency $f_c=1/4$ cycle per unit. The envelope is
$\operatorname{sinc}(x/4)$ because $2\sqrt{1/4}=1$.
The carrier advances a quarter turn per sample.

| Position | Real | Imaginary |
| --- | --- | --- |
| -1 | 0.000000 | -0.900316 |
| 0 | 1.000000 | 0.000000 |
| 1 | 0.000000 | 0.900316 |
| 2 | -0.636620 | 0.000000 |
| 3 | 0.000000 | -0.300105 |
| 4 | 0.000000 | 0.000000 |

At position 1 the carrier points up the imaginary axis. The
real part is zero but the imaginary part is
$\sin(\pi/4)/(\pi/4)=2\sqrt{2}/\pi$. At position 4 the envelope
itself vanishes, so both components are zero. Looking only at the
real part would make these different causes hard to distinguish.
<!-- /shared -->

## Calculate the samples

The 16 samples run from -8 to 7. Array index 8 holds the value at $x=0$. The frequency is in cycles per unit of the scaled coordinate. The bandwidth gives the full spectral width in those units.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real, imag } = generate1D({
  type: 'shannon-wavelet', dimension: 16,
  params: { amplitude: 2, center: 0, width: 1, bandwidth: 0.25, frequency: 0.25 }
})

console.table([-1, 0, 1, 2, 3, 4].map(x => ({
  Position: x, 'Real': real[8 + x], 'Imaginary': imag[8 + x]
})))
```

<!-- shared:definition -->
## Definition and Channels

Let $t=(x-x_0)/\sigma$. The generator uses the complex Shannon family

```math
\psi(x)=A_0\sqrt{B}\,\operatorname{sinc}(Bt)e^{\mathrm{i} 2\pi f_c t},
\qquad \operatorname{sinc}(u)=\frac{\sin(\pi u)}{\pi u},\quad \operatorname{sinc}(0)=1.
```

This is the bandwidth/carrier convention described by
[PyWavelets](https://pywavelets.readthedocs.io/en/latest/ref/cwt.html#shannon-wavelets).
The sinc inside this wavelet is always normalized; the convention chosen for a separate sinc signal does not change this definition.

The complex profile retains both the cosine and sine components. Its real part is

```math
\operatorname{Re}\psi(x)=A_0\sqrt{B}\,\operatorname{sinc}(Bt)\cos(2\pi f_c t).
```

At the center, the real value is $A_0\sqrt{B}$ and the imaginary value is zero.
Both components stay within $\pm|A_0|\sqrt{B}$; those are conservative display
bounds, not a claim that every sampled window reaches both extremes.
<!-- /shared -->

<!-- shared:energy -->
## Energy and admissibility

The complex wavelet has continuous energy $A_0^2|\sigma|$. The $\sqrt{B}$ factor
normalizes bandwidth, but there is no automatic $1/\sqrt{|\sigma|}$ dilation
normalization. For unit complex energy, choose $|A_0|=1/\sqrt{|\sigma|}$.
When the two real-component bands do not overlap, the real component has half
that energy. Zero amplitude gives the zero signal.

For an admissible bandpass wavelet, choose $|f_c|>B/2$ so that the spectrum stays
away from zero frequency. Other positive-bandwidth choices still define valid
signals, but can include DC and need not be admissible wavelets.
<!-- /shared -->

<!-- shared:spectrum -->
## Continuous Fourier Spectrum

Using $`\widehat\psi(\nu)=\int\psi(x)e^{-\mathrm{i} 2\pi\nu x}\,dx`$,

```math
\widehat\psi(\nu)=\frac{A_0|\sigma|}{\sqrt{B}}e^{-\mathrm{i} 2\pi\nu x_0}
\operatorname{RECT}\!\left(\frac{\sigma\nu-f_c}{B}\right).
```

The complex signal has one band centered at $f_c/\sigma$, with full width
$B/|\sigma|$. The amplitude factor and translation phase are part of the transform.
For the real component, the transform is instead

```math
\frac{A_0|\sigma|}{2\sqrt{B}}e^{-\mathrm{i} 2\pi\nu x_0}
\left[\operatorname{RECT}\!\left(\frac{\sigma\nu-f_c}{B}\right)
+\operatorname{RECT}\!\left(\frac{\sigma\nu+f_c}{B}\right)\right].
```

The two bands add where they overlap. RECT takes half its interior value at
an edge under the symmetric Fourier inversion convention; changing individual
edge values does not change the inverse integral.
<!-- /shared -->

<!-- shared:sampling -->
## Sampling and Localization

The continuous wavelet has infinite time support and finite frequency support.
Haar has the opposite support pattern, but these two wavelets are not literal
Fourier transforms of each other.

A finite sampled window truncates the sinc tails. Its FFT can show leakage
near the band edges. With sample spacing
$\Delta x$, keep $(|f_c|+B/2)/|\sigma|<1/(2\Delta x)$ to avoid aliasing the ideal
bands. A sampled center or sinc zero is represented only when it lies on the grid.
The generator does not automatically antialias or renormalize a truncated window.
<!-- /shared -->

## How to check the calculation

The [Shannon generator](../src/signals/generators/wavelets.js) combines a [normalized sinc](../src/signals/sincKernel.js)
and a complex carrier. Here the continuous band extends from $1/8$
to $3/8$ cycle per sample, below the Nyquist frequency of $1/2$.
At position 2 the carrier equals $-1$, so the real component is
$-2/\pi$. Truncating the sinc tails can spread the energy of a
finite transform beyond the ideal band.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=shannon-wavelet) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:shannon-wavelet). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
