# Highpass Filter Signal

<!-- Generated from Chirplet article metadata -->

## Summary

This generator represents a highpass filter as a frequency response or an impulse response. The filter attenuates frequencies below the cutoff and passes higher frequencies.

$$
H_{\mathrm{HP}}[k],\qquad h[n]=\frac1N\sum_{k=0}^{N-1}H[k]e^{\mathrm{i} 2\pi kn/N}
$$

## Parameters

- **Output** ($\text{Output}$) — Frequency response or inverse-FFT impulse response.
- **Shape** ($\text{Shape}$) — Rectangular, Gaussian, Butterworth (default), or cosine. Uses the operator's transfer function.
- **Amplitude** ($A_0$) — Multiplies the selected output; negative values reverse its sign.
- **Center** ($x_0$) — Integer translation of the selected output, in coordinate samples. Default zero.
- **Cutoff** ($f_c$) — Cutoff in cycles per sample (0–0.5). At N=256, cutoff 0.25 is 64 bins from DC.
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
## Why is the zero-lag weight less than one when the high frequencies pass?

Take a rectangular highpass mask of length 16 with unit amplitude,
center 0 and cutoff 0.125 cycles per sample. Compare the gain at
each bin $k$ with the impulse response at the lag $n=k$. A gain describes
what passes at a frequency. A weight describes how much one input
sample contributes at a particular delay.

| Bin or lag | Gain | Weight |
| --- | --- | --- |
| 0 | 0 | 0.687500 |
| 1 | 0 | -0.266373 |
| 2 | 0 | -0.150888 |
| 3 | 1 | -0.021947 |
| 4 | 1 | 0.062500 |
| 5 | 1 | 0.073724 |

The cutoff falls at bin $16(0.125)=2$. The mask rejects bins
$-2,-1,0,1,2$. The other 11 bins pass, including the single Nyquist
bin. At lag zero the inverse transform averages all gains, giving
$11/16=0.6875$. At nonzero lags the different phases can produce
negative weights.
<!-- /shared -->

## Calculate both responses

The parameter `fftSize` sets the period, while `dimension` sets the number of returned samples. Both are 16 here, so array index 8 represents zero frequency or zero lag in a full centered period.

```js
import { generate1D } from '@nuthatch/math/generate1d'

function profile(output) {
  return generate1D({
    type: 'highpass-filter', dimension: 16,
    params: {
      shape: 'rectangular', output, fftSize: 16,
      amplitude: 1, center: 0, cutoff: 0.125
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
cycles per sample. A rectangular highpass mask with amplitude
1 and center 0 sets the gain $H[k]$ to 1 when $q_k/N\gt f_c$.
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

Sum the impulse response over one period. It should sum to zero
up to rounding, because the mask rejects a constant signal. Add a
rectangular lowpass impulse response with the same cutoff to recover
a unit impulse at zero lag. Cropping the sequence can change its gains. The sharp
cutoff rule in this example applies to the rectangular shape.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=highpass-filter) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:highpass-filter). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
