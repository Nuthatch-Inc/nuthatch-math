# Bandpass Filter Signal

<!-- Generated from Chirplet article metadata -->

## Summary

This generator represents a bandpass filter as a frequency response or an impulse response. The two cutoff frequencies define the band that the filter passes.

$$
H_{\mathrm{BP}}[k],\qquad h[n]=\frac1N\sum_{k=0}^{N-1}H[k]e^{\mathrm{i} 2\pi kn/N}
$$

## Parameters

- **Output** ($\text{Output}$) — Frequency response or inverse-FFT impulse response.
- **Shape** ($\text{Shape}$) — Rectangular, Gaussian, Butterworth (default), or cosine. Uses the operator's transfer function.
- **Amplitude** ($A_0$) — Multiplies the selected output; negative values reverse its sign.
- **Center** ($x_0$) — Integer translation of the selected output, in coordinate samples. Default zero.
- **Low Cutoff** ($f_L$) — Lower cutoff in cycles per sample (0–0.5). Reversed cutoffs are sorted for calculation.
- **High Cutoff** ($f_H$) — Upper cutoff in cycles per sample (0–0.5).
- **Rolloff** ($\Delta$) — Cycles per sample. Gaussian uses half this value as its decay scale. Cosine tapers across the full width.
- **Order** ($n$) — Steepness from 1 to 10; integer values give conventional Butterworth orders.
- **FFT Length** ($N$) — Power-of-two period of the filter signal, 2–16384; default 256. Match the signal dimension for one complete Fourier pair.

## Properties

- Real frequency mask and real inverse-DFT impulse response.
- Explicit FFT length fixes the sample period.
- Available as a 1D signal and a separable 2D component.

---

<!-- End generated reference -->

<!-- shared:example -->
## How many bins pass between the two cutoffs?

Use a rectangular mask of length 16, amplitude 1 and center 0.
Place the cutoffs at 0.125 and 0.25 cycles per sample. Compare
the gain at each bin $k$ with the impulse response at lag $n=k$.
The two values belong to different domains.

| Bin or lag | Gain | Weight |
| --- | --- | --- |
| 0 | 0 | 0.375000 |
| 1 | 0 | 0.136224 |
| 2 | 1 | -0.213388 |
| 3 | 1 | -0.203873 |
| 4 | 1 | 0.000000 |
| 5 | 0 | 0.027097 |

The cutoffs fall at bins $16(0.125)=2$ and $16(0.25)=4$.
Both edges pass, so bins 2, 3 and 4 and their three negative
partners contribute. At lag zero the inverse transform averages
the gains to give $6/16=0.375$. At lag 4 the paired terms give
$2[\cos(\pi)+\cos(3\pi/2)+\cos(2\pi)]/16=0$.
<!-- /shared -->

## Calculate both responses

The parameter `fftSize` sets the period, while `dimension` sets the number of returned samples. Both are 16 here, so array index 8 represents zero frequency or zero lag in a full centered period.

```js
import { generate1D } from '@nuthatch/math/generate1d'

function profile(output) {
  return generate1D({
    type: 'bandpass-filter', dimension: 16,
    params: {
      shape: 'rectangular', output, fftSize: 16,
      amplitude: 1, center: 0, lowCutoff: 0.125, highCutoff: 0.25
    }
  }).real
}

const gain = profile('response')
const impulse = profile('impulse')
console.table([0, 1, 2, 3, 4, 5].map(k => ({
  'Bin or lag': k, Gain: gain[8 + k], Weight: impulse[8 + k]
})))
```

<!-- shared:outputs -->
## The Two Outputs

For FFT length $N$, let $q_k=\min(k,N-k)$ for $k=0,\ldots,N-1$.
The distance $q_k$ in bins gives an absolute frequency of $q_k/N$
cycles per sample. A rectangular bandpass mask with amplitude
1 and center 0 sets the gain $H[k]$ to 1 when $f_L\leq q_k/N\leq f_H$.
Elsewhere the gain is zero. Other shapes can take intermediate gains.
Multiplying a cutoff or rolloff by $N$ converts it to bins.

The inverse discrete Fourier transform converts those gains to
the weights $h[n]$ of the impulse response.

$$h[n]=\frac1N\sum_{k=0}^{N-1}H[k]e^{\mathrm{i} 2\pi kn/N}.$$
<!-- /shared -->

## How to check the calculation

The [response generator](../src/signals/generators/filterResponses.js) samples a
[filter shape](../src/signals/operations/filterShapes.js) and computes
the inverse transform with divisor $N$.

Check the sum of one period of the impulse response. Since
the mask rejects bin 0, the sum vanishes up to rounding. For
an additional check, the response to a cosine with three cycles
in the record has unit gain under raw circular convolution. Cropping the sequence can change its gains. The sharp
cutoff rule in this example applies to the rectangular shape.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=bandpass-filter) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:bandpass-filter). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
