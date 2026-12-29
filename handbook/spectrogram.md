# STFT / Spectrogram

<!-- Generated from Chirplet article metadata -->

## Summary

A spectrogram shows how the frequency content of a signal changes over time. The short-time Fourier transform (STFT) measures the frequencies in each windowed section of the signal. Each column of the spectrogram shows the squared magnitudes of those measurements.

```math
X[m, k] = \sum_{n=0}^{M-1} x[mH + n]\, w[n]\, e^{-\mathrm{i} 2\pi k n / F}
```

## Parameters

- **Window Length** ($M$) — Samples per frame. Signal 1D chooses 64 for a 256-sample signal. The FFT length rounds up to a power of two.
- **Hop Size** ($H$) — Samples between successive frames, rounded down to at least one. Smaller hops give more closely spaced measurements.
- **Window Type** ($w$) — Choose how much weight to give each sample. A rectangular window gives every sample the same weight. A Hann window gives less weight to samples near the ends.

## Properties

- **Complex STFT is linear**: $`\text{STFT}\{a f + b g\} = a\,\text{STFT}\{f\} + b\,\text{STFT}\{g\}`$. The squared-magnitude spectrogram is not linear.
- **Resolution tradeoff**: A shorter window locates changes in time more precisely. A longer window separates closer frequencies. For a continuous window, the RMS spreads obey the Gabor limit $`\Delta t\,\Delta f \geq \tfrac{1}{4\pi}`$.
- **Phase matters**: Weighted overlap-add uses the complex STFT coefficients and requires nonzero window coverage at every sample you want to recover. The spectrogram discards phase.
- **Spectrogram**: the displayed image is $|X[m,k]|^2$, the squared magnitude.

---

<!-- End generated reference -->

<!-- shared:principle -->
The STFT gives a complex number for each frequency in each frame. The
**spectrogram** shows the squared magnitude of each number. It tells
you how strong that frequency is in the frame, but it discards the phase.
<!-- /shared -->

<!-- shared:example -->
## When does a tone change frequency?

Split the samples $[1,1,1,1,1,-1,1,-1]$ into two consecutive rectangular windows of length 4. The first window holds a constant signal. In the second window the samples alternate in sign. Compare the power at zero frequency with the power at the Nyquist frequency, half the sampling rate.

| Window | Zero frequency | Nyquist frequency |
| --- | --- | --- |
| 1 | 16.000000 | 0.000000 |
| 2 | 0.000000 | 16.000000 |

At zero frequency the four samples in the first window add to 4. In the second window the Nyquist basis alternates in sign along with the signal, so the four products add to 4. Squaring these unscaled Fourier magnitudes gives 16 in each occupied bin.
<!-- /shared -->

## Run the calculation

```js
import { computeSpectrogram } from '@nuthatch/math/analysis'

const samples = [1, 1, 1, 1, 1, -1, 1, -1]
const { data, bins } = computeSpectrogram(samples, undefined, {
  windowLength: 4, hopSize: 4, window: 'rect'
})
console.table([0, 1].map(frame => ({
  Window: frame + 1,
  'Zero frequency': data[frame * bins],
  'Nyquist frequency': data[frame * bins + 2]
})))
```

The [short-time Fourier transform](../src/signals/transforms/stft.js) stores one set of frequency bins per window.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=spectrogram) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#stack:spectrogram). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-27.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
