# Hamming Window

<!-- Generated from Chirplet article metadata -->

## Summary

Raised cosine window with coefficients chosen for a low peak sidelobe. Widely used in speech processing and spectral analysis.

$$
A_0 \cdot \mathrm{HAMM}\left[\frac{x - x_0}{b}\right]
$$

## Parameters

- **Amplitude** ($A_0$) — Signed value at the window center.
- **Center** ($x_0$) — Horizontal position where the window takes its center value.
- **Half Width** ($b$) — Distance from the center to either edge. The full span is $2|b|$.

## Properties

- Finite support: $|x - x_0| \leq |b|$
- Center value: $f(x_0) = A_0$
- Non-zero at edges: $f(x_0 \pm b) = 0.08 A_0$
- Peak sidelobe near $-42.7$ dB
- Sidelobe rolloff: $-6$ dB/octave

---

<!-- End generated reference -->

<!-- shared:example -->
## Why does the window keep a nonzero sample at the edge?

Use a Hamming window of amplitude 1, center 0 and half-width 4.
Read the weights from the center to the first sample beyond the edge.
The left half mirrors the right half.

| Position | Weight |
| --- | --- |
| 0 | 1.000000 |
| 1 | 0.865269 |
| 2 | 0.540000 |
| 3 | 0.214731 |
| 4 | 0.080000 |
| 5 | 0.000000 |

At position 4 the cosine equals $-1$, so the weight is
$0.54-0.46=0.08$. At position 5 the support has ended and the
weight is zero. A constant signal of height 10 therefore drops
from 0.8 to zero across that last interval.
<!-- /shared -->

## Calculate the samples

The 16 samples run from -8 to 7. Array index 8 holds the value at $x=0$. The parameter `width` measures the distance from the center to either endpoint.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'hamming-window', dimension: 16,
  params: { amplitude: 1, center: 0, width: 4 }
})

console.table([0, 1, 2, 3, 4, 5].map(x => ({
  Position: x, 'Weight': real[8 + x]
})))
```

<!-- shared:definition -->
## Description

The **Hamming window** is a raised cosine window with coefficients chosen to suppress the largest sidelobe in the frequency domain. Named after Richard Hamming, it is one of the most widely used windows in signal processing.

$$w(x) = A_0 \cdot \left(0.54 + 0.46 \cos\left[\pi \frac{x - x_0}{b}\right]\right)$$

for $|x - x_0| \leq |b|$, and zero elsewhere.

## Comparison with Hann Window

The Hamming window differs from the Hann (Hanning) window only in the coefficients:

| Window  | Coefficients    | Edge Value | Peak Sidelobe |
| ------- | --------------- | ---------- | -------------- |
| Hann    | 0.50 + 0.50 cos | 0          | -31.5 dB       |
| Hamming | 0.54 + 0.46 cos | 0.08       | -42.7 dB       |

The Hamming window sacrifices smooth tapering to zero at the edges in exchange for better sidelobe suppression.

## Spectral Properties

| Property         | Value          |
| ---------------- | -------------- |
| Main lobe width  | ≈4 bins (between first zeros) |
| Peak sidelobe   | −42.7 dB       |
| Sidelobe rolloff | −6 dB/octave   |
| Scalloping loss  | 1.75 dB        |
| Coherent gain  | 0.54           |

The −42 dB peak sidelobe is the key advantage of the Hamming window, making it excellent for applications where nearby strong signals might mask weaker ones.
<!-- /shared -->

<!-- shared:coefficients -->
## The 0.54/0.46 Coefficients

The constant and cosine terms reduce leakage near the first Hann sidelobe. In the
continuous transform, requiring an exact zero at 2.5 bins from DC gives
the coefficient

$$\alpha = \frac{25}{46} \approx 0.5435$$

This gives the window formula:

$$w(x) = A_0\left(\alpha + (1-\alpha)\cos\left[\frac{\pi(x-x_0)}{b}\right]\right)$$

for $|x-x_0|\leq |b|$, and zero outside. Its center value is $A_0$.

The generator uses the conventional rounded coefficients 0.54 and 0.46. They give slightly different sidelobes from the exact cancellation variant.
<!-- /shared -->

<!-- shared:spectra -->
## Window Function Comparison

| Window      | Main Lobe | Peak Sidelobe | Best For                 |
| ----------- | --------- | -------------- | ------------------------ |
| Rectangle   | Narrowest | −13 dB         | Frequency resolution     |
| Hann        | Medium    | −31 dB         | General purpose          |
| **Hamming** | Medium    | **−42 dB**     | **Sidelobe suppression** |
| Blackman    | Wide      | −58 dB         | Dynamic range            |

## Reading the Spectral Numbers

These values describe the unit-amplitude window and are approximate continuous
or long-window limits. A frequency bin here means the reciprocal of the full
window support; finite sampled windows can differ slightly. Zero-to-zero main
lobe width is distinct from the full −3 dB width (about **1.30 bins**).
<!-- /shared -->

<!-- shared:support -->
## Sampled Support and Parameters

Both endpoints belong to the window and retain $0.08A_0$. There is a jump to
zero immediately outside. Multiplying by a midpoint-valued RECT would halve
those two endpoint samples, so the generated equation states the support with
an explicit inequality instead.
<!-- /shared -->

<!-- shared:fourier -->
## Continuous Fourier transform

For the Fourier convention $W(\nu)=\int w(x)e^{-\mathrm{i} 2\pi\nu x}dx$,
let $L=2|b|$. The complete continuous transform is

$$W(\nu)=A_0 L e^{-\mathrm{i} 2\pi\nu x_0}
\left[0.54\operatorname{sinc}(L\nu)
+0.23\operatorname{sinc}(L\nu-1)
+0.23\operatorname{sinc}(L\nu+1)\right],$$

using normalized sinc. The phase factor accounts for translation. The compact
support is sampled directly; it is not automatically fit to the signal length.
Tiny support shifts at a large coordinate can be below floating-point resolution,
particularly in the single-precision polar GPU calculation.
<!-- /shared -->

## How to check the calculation

The [Hamming generator](../src/signals/generators/windows.js) includes both endpoints. To check the
sum, count the center once and the weights at 1 through 4 twice.
The sum is 4.4. Dropping both endpoints would give 4.24. The
[unitary 16-point transform](fft.md) of the full record has a
zero-frequency coefficient of $4.4/4=1.1$.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=hamming-window) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-25, for readability by GPT-6.1 Terra High on 2026-12-26, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:hamming-window). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
