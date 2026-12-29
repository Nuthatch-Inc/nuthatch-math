# Blackman Window

<!-- Generated from Chirplet article metadata -->

## Summary

The Blackman window combines three cosine terms. Its highest sidelobe is about 58 dB below the main peak. The lower sidelobes can help reveal a weak signal near a strong one. The main peak is wider than with Hann or Hamming, which makes closely spaced frequencies harder to distinguish.

$$
A_0 \cdot \mathrm{BLKM}\left[\frac{x - x_0}{b}\right]
$$

## Parameters

- **Amplitude** ($A_0$) — Signed value at the window center.
- **Center** ($x_0$) — Horizontal position where the window takes its center value.
- **Half Width** ($b$) — Distance from the center to either edge. The full span is $2|b|$.

## Properties

- Finite support: $|x - x_0| \leq |b|$
- Center value: $f(x_0) = A_0$
- Zero at edges: $f(x_0 \pm b) = 0$
- Peak sidelobe: $-58$ dB (excellent)
- Sidelobe rolloff: $-18$ dB/octave

---

<!-- End generated reference -->

<!-- shared:example -->
## Why does the weight fall below one half halfway to the edge?

Use a Blackman window centered at 0 with amplitude 1 and half-width
4. Each sample of a signal is multiplied by the weight at its position.
The table gives the right half of the window and one point beyond it.

| Position | Weight |
| --- | --- |
| 0 | 1.000000 |
| 1 | 0.773553 |
| 2 | 0.340000 |
| 3 | 0.066447 |
| 4 | 0.000000 |
| 5 | 0.000000 |

At position 2 the first cosine has angle $\pi/2$ and contributes
zero. The second has angle $\pi$ and contributes $-0.08$, leaving
$0.42-0.08=0.34$. At the edge the contributions are $0.42-0.50+0.08$,
which cancel. A signal of height 10 would retain height 3.4 at
position 2 and vanish at the edge.
<!-- /shared -->

## Calculate the samples

The 16 samples run from -8 to 7. Array index 8 holds the value at $x=0$. The parameter `width` measures the distance from the center to either endpoint.

```js
import { generate1D } from '@nuthatch/math/generate1d'

const { real } = generate1D({
  type: 'blackman-window', dimension: 16,
  params: { amplitude: 1, center: 0, width: 4 }
})

console.table([0, 1, 2, 3, 4, 5].map(x => ({
  Position: x, 'Weight': real[8 + x]
})))
```

<!-- shared:definition -->
## Description

The Blackman window tapers a signal with a sum of three cosine terms, including the constant term. The low sidelobes help reveal weak spectral features near much stronger ones.

$$w(x) = A_0 \cdot \left(0.42 + 0.5 \cos\left[\pi \frac{x - x_0}{b}\right] + 0.08 \cos\left[2\pi \frac{x - x_0}{b}\right]\right)$$

for $|x - x_0| \leq |b|$, and zero elsewhere.

## Coefficient Variations

Two sets of coefficients are commonly used:

### Standard (Approximate) Blackman

$$a_0 = 0.42, \quad a_1 = 0.50, \quad a_2 = 0.08$$

These simple coefficients give peak sidelobes at −58 dB.

### Exact Blackman

$$a_0 = \frac{7938}{18608} \approx 0.42659, \quad a_1 = \frac{9240}{18608} \approx 0.49656, \quad a_2 = \frac{1430}{18608} \approx 0.07685$$

With these coefficients the continuous spectrum has zeros at 3.5 and 4.5
bins from DC on either side. Nearby frequencies still have small sidelobes.
The window itself has nonzero values at its endpoints. The generator uses
the standard Blackman window above.

## Spectral Properties

The following values apply to the standard coefficients. They approximate the continuous or long-window limits.

| Property | Standard Blackman |
| --- | --- |
| Main lobe width, between first zeros | 6 bins |
| Full −3 dB width | 1.64 bins |
| Peak sidelobe | −58 dB |
| Sidelobe rolloff | −18 dB/octave |
| Coherent gain | 0.42 |

The exact-Blackman variant is described for comparison, not implemented as an
option. Its nonzero endpoint changes the far-sidelobe decay to −6 dB/octave;
it should not inherit the standard window's spectral table. See the
[SciPy Blackman reference](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.windows.blackman.html).
<!-- /shared -->

<!-- shared:cosines -->
## Three-Term Window Family

The Blackman window belongs to the generalized cosine window family:

$$w(x) = \sum_{k=0}^{K-1} a_k \cos\left[\frac{k\pi(x-x_0)}{b}\right]$$

| Window          | Terms | Peak Sidelobe |
| --------------- | ----- | -------------- |
| Rectangular     | 1     | −13 dB         |
| Hann            | 2     | −31 dB         |
| Hamming         | 2     | −43 dB         |
| **Blackman**    | **3** | **−58 dB**     |
| Blackman-Harris | 4     | −92 dB         |
<!-- /shared -->

<!-- shared:spectra -->
## Window Function Comparison

| Window          | Main Lobe  | Peak Sidelobe | Dynamic Range |
| --------------- | ---------- | -------------- | ------------- |
| Hann            | 4 bins     | −31 dB         | Medium        |
| Hamming         | 4 bins     | −43 dB         | Good          |
| **Blackman**    | **6 bins** | **−58 dB**     | **Excellent** |
| Blackman-Harris | 8 bins     | −92 dB         | Outstanding   |

## Reading the Spectral Numbers

These values describe the unit-amplitude window and are approximate continuous
or long-window limits. A frequency bin here means the reciprocal of the full
window support; finite sampled windows can differ slightly. Zero-to-zero main
lobe width is distinct from the full −3 dB width (about **1.64 bins**).
<!-- /shared -->

<!-- shared:fourier -->
## Computing the spectrum

The standard window can be factored as

$$w(x)=A_0 c^2(0.36+0.64c^2),\qquad
c=\cos\left(\frac{\pi(x-x_0)}{2b}\right),$$

inside its support, and zero outside. This form preserves the small positive
values near the edges without subtracting nearly equal terms. It uses the
same 0.42/0.50/0.08 Blackman definition.

For a unit-amplitude continuous window, the mean over its support is 0.42 and
the mean square is $0.42^2+(0.50^2+0.08^2)/2=0.3046$. Scaling does not
normalize area or energy. With $L=2|b|$ and Fourier kernel
$e^{-\mathrm{i} 2\pi\nu x}$, the complete transform is

$$W(\nu)=A_0 L e^{-\mathrm{i} 2\pi\nu x_0}
\left[0.42\operatorname{sinc}(L\nu)
+0.25\operatorname{sinc}(L\nu-1)+0.25\operatorname{sinc}(L\nu+1)
+0.04\operatorname{sinc}(L\nu-2)+0.04\operatorname{sinc}(L\nu+2)\right],$$

where sinc is normalized. Finite sampled transforms have the sampling and
window-length qualifications stated above. Tiny edge displacements can be
below floating-point coordinate resolution, particularly on the polar GPU path.
<!-- /shared -->

## How to check the calculation

The [Blackman generator](../src/signals/generators/windows.js) factors the three terms to avoid
subtracting nearly equal quantities near an edge. Check the finite
sum by doubling the weights at 1, 2 and 3 and adding the center
once. The sum is 3.36. This gives 0.84 for the zero-frequency
coefficient of a [unitary 16-point transform](fft.md).

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=blackman-window) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:blackman-window). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
