# Lowpass Filter Signal

<!-- Generated from Chirplet article metadata -->

## Summary

This generator represents a lowpass filter as a frequency response or an impulse response. The filter passes frequencies below the cutoff and attenuates higher frequencies.

$$
H_{\mathrm{LP}}[k],\qquad h[n]=\frac1N\sum_{k=0}^{N-1}H[k]e^{\mathrm{i} 2\pi kn/N}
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
## Does a rectangular lowpass filter include the cutoff bin?

A 16-point transform has frequency spacing $1/16$ cycle per sample.
Take a rectangular lowpass mask with unit amplitude, center 0 and
cutoff $0.125=2/16$. The table pairs the gain at bin $k$ with
the impulse response at lag $n=k$. These are samples in different
domains.

| Bin or lag | Gain | Weight |
| --- | --- | --- |
| 0 | 1 | 0.312500 |
| 1 | 1 | 0.266373 |
| 2 | 1 | 0.150888 |
| 3 | 0 | 0.021947 |
| 4 | 0 | -0.062500 |
| 5 | 0 | -0.073724 |

Bin 2 passes, but bin 3 does not. The mask is symmetric, so
bins $-2,-1,0,1,2$ all have gain 1. At zero lag each of the five
contributions is $1/16$. They add to $5/16=0.3125$. At lag 4 the
opposite bins combine as cosines, giving
$[1+2\cos(\pi/2)+2\cos(\pi)]/16=-1/16$.
<!-- /shared -->

## Calculate both responses

The parameter `fftSize` sets the period, while `dimension` sets the number of returned samples. Both are 16 here, so array index 8 represents zero frequency or zero lag in a full centered period.

```js
import { generate1D } from '@nuthatch/math/generate1d'

function profile(output) {
  return generate1D({
    type: 'lowpass-filter', dimension: 16,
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
cycles per sample. A rectangular lowpass mask with amplitude
1 and center 0 sets the gain $H[k]$ to 1 when $q_k/N\leq f_c$.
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

Sum one full period of the impulse response. Its sum should be
1, the gain at zero frequency. A constant input therefore passes
unchanged under raw circular convolution. Cropping the sequence can change its gains. The sharp
cutoff rule in this example applies to the rectangular shape.

<!-- Generated review from the Chirplet math audit -->

---

[Documentation Article](https://chirplet.xyz/?app=Documentation&topic=lowpass-filter) last reviewed for correctness by GPT-6.3 Astra Max on 2026-12-27, for readability by GPT-6.1 Terra High on 2026-12-27, for editing by GPT-6.3 Astra Max on 2026-12-28.

[Documentation of code correctness](https://chirplet.xyz/tools/chirplet-audit/#signal1d:lowpass-filter). Numerical results last checked by GPT-6.3 Astra Max on 2026-12-25. Parameter behavior last checked by GPT-6.3 Astra Max on 2026-12-25.

Maintained by Juliet Fiss. Email [jtotheuliet@gmail.com](mailto:jtotheuliet@gmail.com) for corrections.

<!-- End generated review -->
